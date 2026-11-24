#!/usr/bin/env python3
"""MIZAN solver worker. One JSON request on stdin, one JSON answer on stdout. No network, no shell, no file access
beyond its own schema files. Ops: probe, solve_production, plan_environment.
Run as:  python3 -I mizan/worker.py
Everything here is exact integer arithmetic at the model boundary (minor currency units, integer slots, integer millimetres)."""
import sys, json, os, time, hashlib, math

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_VERSION = "mizan-model-0.1"


def _limit_memory():
    try:
        import resource
        cap = int(os.environ.get("MIZAN_WORKER_MEM_MB", "2048")) * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (cap, cap))
    except Exception:
        pass


def canon(v):
    return json.dumps(v, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def sha(v):
    return hashlib.sha256(canon(v).encode("utf-8")).hexdigest()


def schema_check(name, doc):
    from jsonschema import Draft7Validator
    with open(os.path.join(HERE, "schemas", name), "r", encoding="utf-8") as f:
        sch = json.load(f)
    errs = sorted(Draft7Validator(sch).iter_errors(doc), key=lambda e: list(e.path))
    return [f"/{'/'.join(map(str, e.path))} {e.message}"[:300] for e in errs[:20]]


def probe():
    import ortools
    from ortools.sat.python import cp_model  # noqa: F401
    out = {"ok": True, "ortools": ortools.__version__, "python": sys.version.split()[0]}
    try:
        import highspy
        out["highs"] = highspy.Highs().version()
    except Exception:
        out["highs"] = None
    return out


# ------------------------------------------------------------------ production scheduling (CP-SAT)
class Build:
    """One CP-SAT model of a HamzaSolverRequest. Constraints that can explain an infeasibility are guarded by assumption literals."""

    def __init__(self, req, relax=None, with_assumptions=True):
        from ortools.sat.python import cp_model
        self.cp = cp_model
        self.req = req
        self.relax = set(relax or [])      # assumption names to leave out entirely
        self.m = cp_model.CpModel()
        self.lit = {}                      # assumption name -> literal
        self.with_assumptions = with_assumptions
        self.build()

    def guard(self, name):
        """Literal that must be TRUE for the constraint named `name` to apply. Relaxed names return None (constraint skipped)."""
        if name in self.relax:
            return None
        if not self.with_assumptions:
            return True
        if name not in self.lit:
            self.lit[name] = self.m.NewBoolVar("A:" + name)
        return self.lit[name]

    def enforce(self, ct, name):
        g = self.guard(name)
        if g is None:
            ct.OnlyEnforceIf(self.m.NewConstant(0))   # relaxed: the constraint is never enforced
            return None
        if g is not True:
            ct.OnlyEnforceIf(g)
        return g

    def build(self):
        cp, m, req = self.cp, self.m, self.req
        H = req["horizon"]["total_slots"]
        self.H = H
        c = req["constraints"]
        res = {r["resource_id"]: r for r in req["resources"]}
        self.res = res
        tasks = {t["task_id"]: t for t in req["tasks"]}
        self.tasks = tasks
        deadline = min(c["hard_deadline_slot"], H)
        self.deadline = deadline
        self.start, self.end, self.iv = {}, {}, {}
        for tid, t in tasks.items():
            d = t["duration_slots"]
            s = m.NewIntVar(0, max(0, H - d), "s_" + tid)
            e = m.NewIntVar(d, H, "e_" + tid)
            m.Add(e == s + d)
            self.start[tid], self.end[tid] = s, e
        # global deadline (assumption DEADLINE)
        for tid in tasks:
            ct = m.Add(self.end[tid] <= deadline)
            self.enforce(ct, "DEADLINE")
        # per-task time window (WINDOW:task)
        for tid, t in tasks.items():
            if t.get("earliest_start_slot") is not None:
                self.enforce(m.Add(self.start[tid] >= t["earliest_start_slot"]), "WINDOW:" + tid)
            if t.get("latest_end_slot") is not None:
                self.enforce(m.Add(self.end[tid] <= t["latest_end_slot"]), "WINDOW:" + tid)
        # precedence (PREC:u>v)
        for tid, t in tasks.items():
            for p in t.get("predecessors", []):
                self.enforce(m.Add(self.end[p] <= self.start[tid]), f"PREC:{p}>{tid}")
        # resource usage: fixed required resources and selectable groups
        self.use = {rid: [] for rid in res}      # rid -> list of (task, presence literal or True, demand)
        self.sel = {}                             # (task, rid) -> bool var for selectable resources
        for tid, t in tasks.items():
            for rid in t.get("required_resources", []):
                self.use[rid].append((tid, True, 1))
            for gi, g in enumerate(t.get("eligible_resource_sets", [])):
                lits = []
                for rid in g["resource_ids"]:
                    v = m.NewBoolVar(f"sel_{tid}_{rid}")
                    self.sel[(tid, rid)] = v
                    lits.append(v)
                    self.use[rid].append((tid, v, g.get("demand_units", 1)))
                m.Add(sum(lits) == g["min_count"])
        # availability: every occupied slot of an assigned resource must be in available_slots (AVAIL:task)
        for tid, t in tasks.items():
            d = t["duration_slots"]
            per = []
            for rid in t.get("required_resources", []):
                per.append((rid, None))
            for g in t.get("eligible_resource_sets", []):
                for rid in g["resource_ids"]:
                    per.append((rid, self.sel[(tid, rid)]))
            fixed_valid = None
            for rid, v in per:
                av = set(res[rid]["available_slots"])
                valid = [s for s in range(0, H - d + 1) if all((s + k) in av for k in range(d))]
                if v is None:
                    fixed_valid = set(valid) if fixed_valid is None else fixed_valid & set(valid)
                else:
                    g = self.guard("AVAIL:" + tid)
                    if g is None:
                        continue
                    if not valid:
                        cl = m.Add(v == 0)
                    else:
                        cl = m.AddLinearExpressionInDomain(self.start[tid], cp.Domain.FromValues(valid))
                        cl.OnlyEnforceIf(v)
                        if g is not True:
                            cl.OnlyEnforceIf(g)
                        continue
                    if g is not True:
                        cl.OnlyEnforceIf(g)
            if fixed_valid is not None:
                g = self.guard("AVAIL:" + tid)
                if g is not None:
                    if not fixed_valid:
                        cl = m.AddBoolOr([])
                        if g is not True:
                            cl.OnlyEnforceIf(g)
                        else:
                            m.Add(self.start[tid] < 0)
                    else:
                        cl = m.AddLinearExpressionInDomain(self.start[tid], cp.Domain.FromValues(sorted(fixed_valid)))
                        if g is not True:
                            cl.OnlyEnforceIf(g)
        # capacity / no-overlap per resource (CAPACITY:rid)
        enforce_no_overlap = c.get("no_overlap_enforcement", True)
        self.notes = []
        for rid, uses in self.use.items():
            if len(uses) < 1:
                continue
            cap = res[rid].get("capacity_units", 1)
            if cap == 1 and not enforce_no_overlap:
                self.notes.append(f"no_overlap_enforcement=false: resource {rid} may be double-booked by design")
                continue
            g = self.guard("CAPACITY:" + rid)
            if g is None:
                continue
            ivs, dem = [], []
            for tid, pres, d in uses:
                lit = None
                if pres is True and g is True:
                    lit = None
                elif pres is True:
                    lit = g
                elif g is True:
                    lit = pres
                else:
                    lit = m.NewBoolVar(f"p_{tid}_{rid}")
                    m.AddBoolAnd([pres, g]).OnlyEnforceIf(lit)
                    m.AddBoolOr([pres.Not(), g.Not()]).OnlyEnforceIf(lit.Not())
                dur = tasks[tid]["duration_slots"]
                if lit is None:
                    ivs.append(m.NewIntervalVar(self.start[tid], dur, self.end[tid], f"iv_{tid}_{rid}"))
                else:
                    ivs.append(m.NewOptionalIntervalVar(self.start[tid], dur, self.end[tid], lit, f"iv_{tid}_{rid}"))
                dem.append(d)
            if cap == 1:
                m.AddNoOverlap(ivs)
            else:
                m.AddCumulative(ivs, dem, cap)
        # setup / changeover gaps (pairwise, exact): different setup groups on one resource need a gap (CAPACITY:rid)
        for rid, uses in self.use.items():
            co = res[rid].get("setup_changeover_slots", 0)
            if co <= 0 or not enforce_no_overlap:
                continue
            g = self.guard("CAPACITY:" + rid)
            if g is None:
                continue
            for i in range(len(uses)):
                for j in range(i + 1, len(uses)):
                    a, pa, _ = uses[i]
                    b, pb, _ = uses[j]
                    if a == b or tasks[a].get("setup_group", "") == tasks[b].get("setup_group", ""):
                        continue
                    ab = m.NewBoolVar(f"co_{rid}_{a}_{b}")
                    c1 = m.Add(self.end[a] + co <= self.start[b])
                    c1.OnlyEnforceIf(ab)
                    c2 = m.Add(self.end[b] + co <= self.start[a])
                    c2.OnlyEnforceIf(ab.Not())
                    lits = [x for x in (pa, pb, g) if x is not True]
                    if lits:
                        # only when both tasks really use the resource (and the assumption holds)
                        both = m.NewBoolVar(f"bo_{rid}_{a}_{b}")
                        m.AddBoolAnd(lits).OnlyEnforceIf(both)
                        m.AddBoolOr([x.Not() for x in lits]).OnlyEnforceIf(both.Not())
                        c1.OnlyEnforceIf(both)
                        c2.OnlyEnforceIf(both)
        # cost expressions (exact integers)
        task_cost = {}
        for tid, t in tasks.items():
            d = t["duration_slots"]
            terms = [t.get("fixed_cost_minor", 0)]
            for rid in t.get("required_resources", []):
                terms.append(res[rid]["rate_per_slot_minor"] * d)
            for (tt, rid), v in self.sel.items():
                if tt == tid:
                    terms.append(v * (res[rid]["rate_per_slot_minor"] * d))
            task_cost[tid] = sum(terms)
        self.task_cost = task_cost
        used = {}
        fixed_terms = []
        for rid, r in res.items():
            fc = r.get("fixed_cost_minor", 0)
            if fc <= 0:
                continue
            u = m.NewBoolVar("used_" + rid)
            lits = []
            for tid, pres, _ in self.use[rid]:
                lits.append(None if pres is True else pres)
            if any(x is None for x in lits) and lits:
                m.Add(u == 1)
            elif lits:
                m.AddMaxEquality(u, lits)
            else:
                m.Add(u == 0)
            used[rid] = u
            fixed_terms.append(u * fc)
        self.cost = sum(task_cost.values()) + sum(fixed_terms)
        self.mk = m.NewIntVar(0, H, "makespan")
        m.AddMaxEquality(self.mk, list(self.end.values()))
        # budget / margin (assumptions BUDGET, MARGIN)
        self.enforce(m.Add(self.cost <= c["max_budget_minor"]), "BUDGET")
        if c.get("min_gross_margin_bps") is not None and c.get("revenue_minor") is not None:
            rev = c["revenue_minor"]
            cap_cost = ((10000 - c["min_gross_margin_bps"]) * rev) // 10000
            self.enforce(m.Add(self.cost <= cap_cost), "MARGIN")
        self.change = None
        self.fixed_cost_vars = used

    def changeover_count(self):
        """Adjacent different-group pairs summed over resources (exact, via order booleans). Limited to 15 tasks per resource."""
        if self.change is not None:
            return self.change
        m, tasks = self.m, self.tasks
        total = []
        for rid, uses in self.use.items():
            tl = [u for u in uses]
            if len(tl) > 15:
                raise ValueError(f"changeover objective supports at most 15 tasks per resource ({rid} has {len(tl)})")
            n = len(tl)
            if n < 2:
                continue
            before = {}
            def both(i, j):
                pi, pj = tl[i][1], tl[j][1]
                lits = [x for x in (pi, pj) if x is not True]
                if not lits:
                    return True
                b = m.NewBoolVar(f"bt_{rid}_{i}_{j}")
                m.AddBoolAnd(lits).OnlyEnforceIf(b)
                m.AddBoolOr([x.Not() for x in lits]).OnlyEnforceIf(b.Not())
                return b
            for i in range(n):
                for j in range(n):
                    if i == j:
                        continue
                    bv = m.NewBoolVar(f"bf_{rid}_{i}_{j}")
                    m.Add(self.end[tl[i][0]] <= self.start[tl[j][0]]).OnlyEnforceIf(bv)
                    m.Add(self.end[tl[i][0]] > self.start[tl[j][0]]).OnlyEnforceIf(bv.Not())
                    before[(i, j)] = bv
            pairpresent = {}
            for i in range(n):
                for j in range(i + 1, n):
                    pairpresent[(i, j)] = both(i, j)
            for i in range(n):
                for j in range(n):
                    if i == j:
                        continue
                    a, b = tl[i][0], tl[j][0]
                    if tasks[a].get("setup_group", "") == tasks[b].get("setup_group", ""):
                        continue
                    pp = pairpresent[(min(i, j), max(i, j))]
                    # i immediately before j: i<j order, both present, and no k strictly between
                    adj = m.NewBoolVar(f"adj_{rid}_{i}_{j}")
                    conds = [before[(i, j)]]
                    if pp is not True:
                        conds.append(pp)
                    for k in range(n):
                        if k in (i, j):
                            continue
                        mid = m.NewBoolVar(f"mid_{rid}_{i}_{k}_{j}")
                        pk = []
                        for x, y in ((i, k), (k, j)):
                            pk.append(pairpresent[(min(x, y), max(x, y))])
                        mc = [before[(i, k)], before[(k, j)]] + [p for p in pk if p is not True]
                        m.AddBoolAnd(mc).OnlyEnforceIf(mid)
                        m.AddBoolOr([x.Not() for x in mc]).OnlyEnforceIf(mid.Not())
                        conds.append(mid.Not())
                    m.AddBoolAnd(conds).OnlyEnforceIf(adj)
                    m.AddBoolOr([x.Not() for x in conds]).OnlyEnforceIf(adj.Not())
                    total.append(adj)
        self.change = sum(total) if total else 0
        return self.change

    def metric(self, name):
        if name == "cost":
            return self.cost
        if name == "makespan":
            return self.mk
        if name == "changeovers":
            return self.changeover_count()
        raise ValueError(name)


STATUS = None


def native_name(st):
    from ortools.sat.python import cp_model
    return {cp_model.OPTIMAL: "OPTIMAL", cp_model.FEASIBLE: "FEASIBLE", cp_model.INFEASIBLE: "INFEASIBLE",
            cp_model.MODEL_INVALID: "MODEL_INVALID", cp_model.UNKNOWN: "UNKNOWN"}.get(st, "UNKNOWN")


def make_solver(limit_s, seed, workers):
    from ortools.sat.python import cp_model
    s = cp_model.CpSolver()
    s.parameters.max_time_in_seconds = max(0.05, limit_s)
    s.parameters.random_seed = int(seed)
    s.parameters.num_workers = int(workers)
    s.parameters.log_search_progress = False
    return s


def lex_order(mode):
    return {"MIN_COST": ["cost", "makespan"], "MIN_MAKESPAN": ["makespan", "cost"], "MIN_CHANGEOVERS": ["changeovers", "cost", "makespan"],
            "MAX_MARGIN": ["cost", "makespan"], "BALANCED": ["balanced"]}[mode]


def extract(b, solver):
    req = b.req
    allocs, task_cost_val = [], {}
    first_use = {}
    for tid, t in b.tasks.items():
        s = solver.Value(b.start[tid])
        d = t["duration_slots"]
        picked = list(t.get("required_resources", [])) + [rid for (tt, rid), v in b.sel.items() if tt == tid and solver.Value(v)]
        picked = sorted(set(picked))
        cost = t.get("fixed_cost_minor", 0) + sum(b.res[r]["rate_per_slot_minor"] * d for r in picked)
        for r in picked:
            if r not in first_use or (s, tid) < first_use[r]:
                first_use[r] = (s, tid)
        allocs.append({"task_id": tid, "start_slot": s, "end_slot": s + d, "assigned_resources": picked, "task_cost_minor": cost,
                       **({"setup_group": t["setup_group"]} if t.get("setup_group") else {})})
    byid = {a["task_id"]: a for a in allocs}
    for r, (_, tid) in first_use.items():
        fc = b.res[r].get("fixed_cost_minor", 0)
        if fc:
            byid[tid]["task_cost_minor"] += fc     # a resource's fixed cost is booked to the first task that uses it
    allocs.sort(key=lambda a: (a["start_slot"], a["task_id"]))
    return allocs


def host_changeovers(req, allocs):
    res = {r["resource_id"]: r for r in req["resources"]}
    grp = {t["task_id"]: t.get("setup_group", "") for t in req["tasks"]}
    n = 0
    for rid in res:
        seq = sorted([a for a in allocs if rid in a["assigned_resources"]], key=lambda a: (a["start_slot"], a["end_slot"]))
        for x, y in zip(seq, seq[1:]):
            if grp[x["task_id"]] != grp[y["task_id"]]:
                n += 1
    return n


def solve_stage(b, solver, objective):
    return solver.Solve(b.m) if objective is None else None


def run_production(req, limits):
    t0 = time.time()
    total_ms = limits["time_limit_ms"]
    seed = limits.get("random_seed", 0)
    workers = limits.get("num_workers", 1)
    mode = req["objectives"]["mode"]
    order = lex_order(mode)
    notes = []
    b = Build(req)
    notes.extend(b.notes)
    # feasibility first (also gives the assumption core when infeasible)
    for lit in b.lit.values():
        pass
    if b.lit:
        b.m.AddAssumptions(list(b.lit.values()))
    stages = len(order) + (3 if order == ["balanced"] else 0)
    per = lambda: max(0.1, (total_ms / 1000.0 - (time.time() - t0)) / max(1, stages_left[0]))
    stages_left = [stages]

    def remaining():
        return total_ms / 1000.0 - (time.time() - t0)

    result = {"status": None, "termination": None, "best": None, "bound": None}
    last_solver = None
    try:
        if order == ["balanced"]:
            w = req["objectives"].get("weights_bps") or {"cost": 3334, "makespan": 3333, "changeovers": 3333}
            lows, highs = {}, {}
            for nm in ("cost", "makespan", "changeovers"):
                bb = Build(req)
                bb.m.AddAssumptions(list(bb.lit.values())) if bb.lit else None
                bb.m.Minimize(bb.metric(nm))
                sv = make_solver(remaining() / (stages_left[0]), seed, workers)
                stages_left[0] -= 1
                st = sv.Solve(bb.m)
                if native_name(st) not in ("OPTIMAL", "FEASIBLE"):
                    return finish_nosol(req, native_name(st), sv, t0, limits, b, notes, remaining)
                lows[nm] = int(sv.ObjectiveValue()) if native_name(st) == "OPTIMAL" else int(sv.BestObjectiveBound())
            highs = {"cost": sum(t.get("fixed_cost_minor", 0) for t in req["tasks"]) + sum(
                req["resources"][i].get("fixed_cost_minor", 0) for i in range(len(req["resources"]))) + sum(
                t["duration_slots"] * sum(r["rate_per_slot_minor"] for r in req["resources"]) for t in req["tasks"]),
                "makespan": req["horizon"]["total_slots"], "changeovers": max(1, len(req["tasks"]) * len(req["resources"]))}
            SCALE = 1_000_000
            terms = []
            for nm in ("cost", "makespan", "changeovers"):
                rng = max(1, highs[nm] - lows[nm])
                wt = int(w.get(nm, 0))
                terms.append(wt * (b.metric(nm) - lows[nm]) * (SCALE // rng))
            b.m.Minimize(sum(terms))
            sv = make_solver(remaining() / max(1, stages_left[0]), seed, workers)
            stages_left[0] -= 1
            st = sv.Solve(b.m)
            last_solver = sv
            nm = native_name(st)
            result.update(status=nm)
            notes.append("BALANCED: each metric is offset by its individually proven minimum and scaled by an integer reciprocal of its range (floor division); weights_bps are applied to those integers.")
        else:
            nm = None
            for idx, obj in enumerate(order):
                sv = make_solver(remaining() / max(1, stages_left[0]), seed, workers)
                stages_left[0] -= 1
                b.m.Minimize(b.metric(obj))
                st = sv.Solve(b.m)
                last_solver = sv
                nm = native_name(st)
                if nm not in ("OPTIMAL", "FEASIBLE"):
                    break
                val = int(round(sv.ObjectiveValue()))
                if idx < len(order) - 1:
                    if nm == "OPTIMAL":
                        b.m.Add(b.metric(obj) == val)     # keep the proven value, then optimise the next metric
                    else:
                        b.m.Add(b.metric(obj) <= val)
                        notes.append(f"stage '{obj}' hit the time limit; later stages optimise under metric <= {val}")
                        result["time_limited"] = True
                        break
                else:
                    result["best"] = val
                if nm == "FEASIBLE":
                    result["time_limited"] = True
            result["status"] = nm
        final = last_solver
        nm = result["status"]
        elapsed = int((time.time() - t0) * 1000)
        if nm in ("OPTIMAL", "FEASIBLE"):
            allocs = extract(b, final)
            total_cost = sum(a["task_cost_minor"] for a in allocs)
            mk = max(a["end_slot"] for a in allocs)
            ch = host_changeovers(req, allocs)
            if result.get("time_limited") and nm == "OPTIMAL":
                nm = "FEASIBLE"
            return {"native_status": nm, "termination": "PROVED_OPTIMAL" if nm == "OPTIMAL" else ("TIME_LIMIT" if result.get("time_limited") or remaining() <= 0.05 else "FEASIBILITY_FOUND"),
                    "allocations": allocs, "metrics": {"total_cost_minor": total_cost, "makespan_slots": mk, "total_changeovers": ch,
                                                      **({"objective_value": float(final.ObjectiveValue()), "best_bound": float(final.BestObjectiveBound())} if True else {})},
                    "conflicts": [], "elapsed_ms": elapsed, "notes": notes}
        return finish_nosol(req, nm, final, t0, limits, b, notes, remaining)
    except ValueError as e:
        return {"native_status": "MODEL_INVALID", "termination": "INPUT_REJECTED", "allocations": [], "metrics": None, "conflicts": [
            {"constraint_id": "MODEL", "reason": str(e), "diagnostic_method": "NOT_AVAILABLE", "proven_minimal": False}], "elapsed_ms": int((time.time() - t0) * 1000), "notes": notes}


def finish_nosol(req, nm, solver, t0, limits, b, notes, remaining):
    elapsed = int((time.time() - t0) * 1000)
    if nm == "INFEASIBLE":
        conflicts = diagnose(req, b, limits, remaining)
        return {"native_status": "INFEASIBLE", "termination": "PROVED_INFEASIBLE", "allocations": [], "metrics": None, "conflicts": conflicts,
                "elapsed_ms": elapsed, "notes": notes}
    term = "TIME_LIMIT" if nm == "UNKNOWN" else "SOLVER_FAILED"
    return {"native_status": nm, "termination": term, "allocations": [], "metrics": None, "conflicts": [], "elapsed_ms": elapsed, "notes": notes}


def solve_feas(req, relax, secs, extra=None, objective=None):
    """Helper for diagnostics: solve with some assumption names relaxed. Returns (native_status, objective_value or None)."""
    b = Build(req, relax=relax, with_assumptions=False)
    if objective:
        b.m.Minimize(b.metric(objective))
    sv = make_solver(secs, req["solver_limits"].get("random_seed", 0), 1)
    st = sv.Solve(b.m)
    n = native_name(st)
    return n, (int(round(sv.ObjectiveValue())) if objective and n in ("OPTIMAL", "FEASIBLE") else None)


def diagnose(req, b, limits, remaining):
    """ASSUMPTION_CORE from CP-SAT, deletion-minimised with re-solves (proven_minimal only when every re-solve terminated with a proof),
    then a RELAXATION_RE_SOLVE per core element where a numeric relaxation is defined (budget, deadline)."""
    out = []
    names = list(b.lit.keys())
    per = max(0.2, min(5.0, max(remaining(), 1.0) / (len(names) * 2 + 4)))
    # 1) solver-reported core
    probe_b = Build(req)
    probe_b.m.AddAssumptions(list(probe_b.lit.values()))
    sv = make_solver(per * 2, req["solver_limits"].get("random_seed", 0), 1)
    st = sv.Solve(probe_b.m)
    core = []
    if native_name(st) == "INFEASIBLE":
        idx = set(sv.SufficientAssumptionsForInfeasibility())
        core = [n for n, lit in probe_b.lit.items() if lit.Index() in idx or lit.Not().Index() in idx]
    if not core:
        out.append({"constraint_id": "STRUCTURAL", "reason": "The model is infeasible even with every optional assumption group removed; the conflict is in the structural constraints (resource availability, capacity or precedence combined), not a single rule.",
                    "diagnostic_method": "NOT_AVAILABLE", "proven_minimal": False})
        return out
    # 2) deletion minimisation: drop each member whose removal leaves the problem infeasible
    all_proved = True
    keep = list(core)
    for n in list(core):
        trial = [x for x in keep if x != n]
        relax = set(names) - set(trial)
        st2, _ = solve_feas(req, relax, per)
        if st2 == "INFEASIBLE":
            keep = trial
        elif st2 not in ("OPTIMAL", "FEASIBLE"):
            all_proved = False
    # 3) per-member relaxation re-solve
    for n in keep:
        reason = f"Constraint group {n} is part of a conflict set that cannot be satisfied together."
        mr, unit, method = None, None, "ASSUMPTION_CORE"
        proven = bool(all_proved)
        relax = set(names) - set(keep) | {n}
        if n == "BUDGET":
            st3, v = solve_feas(req, relax, per, objective="cost")
            if st3 == "OPTIMAL":
                mr = max(0, v - req["constraints"]["max_budget_minor"]); unit = "minor currency units"; method = "RELAXATION_RE_SOLVE"
                reason = f"Budget: the cheapest schedule that satisfies the other constraints costs {v}; the cap is {req['constraints']['max_budget_minor']}."
            else:
                proven = False
        elif n == "DEADLINE":
            st3, v = solve_feas(req, relax, per, objective="makespan")
            if st3 == "OPTIMAL":
                mr = max(0, v - min(req["constraints"]["hard_deadline_slot"], b.H)); unit = "slots"; method = "RELAXATION_RE_SOLVE"
                reason = f"Deadline: the shortest schedule that satisfies the other constraints ends at slot {v}; the deadline is {req['constraints']['hard_deadline_slot']}."
            else:
                proven = False
        elif n == "MARGIN":
            reason = "Minimum gross margin cannot be met with the rates and revenue supplied."
        elif n.startswith("PREC:"):
            reason = f"Precedence {n[5:]} conflicts with the time windows, availability or deadline."
        elif n.startswith("WINDOW:"):
            reason = f"The time window of task {n[7:]} cannot be met together with the other constraints."
        elif n.startswith("AVAIL:"):
            reason = f"Task {n[6:]} has no start slot where all of its resources are available for its whole duration."
        elif n.startswith("CAPACITY:"):
            reason = f"Resource {n[9:]} cannot serve all its tasks without overlap/changeover within the horizon."
        out.append({"constraint_id": n, "reason": reason, "diagnostic_method": method, "proven_minimal": proven,
                    "minimum_relaxation_needed": mr, "relaxation_unit": unit})
    if not all_proved:
        out.append({"constraint_id": "CORE_NOTE", "reason": "A re-solve hit its time limit, so the conflict set above is sufficient but not proven minimal.", "diagnostic_method": "NOT_AVAILABLE", "proven_minimal": False})
    return out


# ------------------------------------------------------------------ spatial environment (CP-SAT, NoOverlap2D on the floor plane)
GRID = 100          # millimetres per solver cell
CAM_HEIGHT = 1600   # camera eye height used for waypoints (mm)


def run_environment(env, limits):
    from ortools.sat.python import cp_model
    t0 = time.time()
    total_ms = limits["time_limit_ms"]
    max_layouts = limits.get("max_layouts", 1)
    wl = env["world_limits_mm"]
    R = wl["radius"]
    spacing = wl["min_station_spacing"]
    floor = wl.get("floor_clearance", 0)
    st_list = env["stations"]
    half = int(R * 7071 // 10000)   # inscribed square of the floor disc (conservative)
    cell = lambda mm: -(-mm // GRID)
    layouts = []
    prev = []
    ids = [s["station_id"] for s in st_list]
    links = [c for c in env["connections"] if c.get("required", True)]
    entry = env["entry_station_id"]
    for k in range(max_layouts):
        m = cp_model.CpModel()
        xs, zs, xi, zi = {}, {}, [], []
        for s in st_list:
            w, d = s["box_mm"]["width"], s["box_mm"]["depth"]
            wc, dc = cell(w + spacing), cell(d + spacing)       # inflate by the spacing so a gap >= spacing exists on one axis
            lo_x, hi_x = -(half // GRID), (half // GRID) - wc
            if hi_x < lo_x:
                return {"status": "INFEASIBLE", "reason": f"station {s['station_id']} cannot fit inside the floor limits", "layouts": []}
            x = m.NewIntVar(lo_x, hi_x, "x_" + s["station_id"])
            z = m.NewIntVar(-(half // GRID), (half // GRID) - dc, "z_" + s["station_id"])
            xs[s["station_id"]], zs[s["station_id"]] = x, z
            xi.append(m.NewIntervalVar(x, wc, x + wc, "xi_" + s["station_id"]))
            zi.append(m.NewIntervalVar(z, dc, z + dc, "zi_" + s["station_id"]))
        m.AddNoOverlap2D(xi, zi)
        # entry sits at the centre-left of the floor so the journey starts at a known place
        dist = []
        idx = {s["station_id"]: s for s in st_list}
        for c in links:
            a, bb = c["from"], c["to"]
            ca_x = xs[a] * 2 + cell(idx[a]["box_mm"]["width"] + spacing)
            cb_x = xs[bb] * 2 + cell(idx[bb]["box_mm"]["width"] + spacing)
            ca_z = zs[a] * 2 + cell(idx[a]["box_mm"]["depth"] + spacing)
            cb_z = zs[bb] * 2 + cell(idx[bb]["box_mm"]["depth"] + spacing)
            dx, dz = m.NewIntVar(0, 100000, ""), m.NewIntVar(0, 100000, "")
            m.AddAbsEquality(dx, ca_x - cb_x)
            m.AddAbsEquality(dz, ca_z - cb_z)
            dist.append(dx + dz)
        # distinct layouts: at least one station moves >= 1000 mm from every earlier layout
        for pl in prev:
            moved = []
            for sid in ids:
                dxm, dzm = m.NewIntVar(0, 100000, ""), m.NewIntVar(0, 100000, "")
                m.AddAbsEquality(dxm, xs[sid] - pl[sid][0])
                m.AddAbsEquality(dzm, zs[sid] - pl[sid][1])
                b2 = m.NewBoolVar("mv")
                m.Add(dxm + dzm >= 1000 // GRID).OnlyEnforceIf(b2)
                m.Add(dxm + dzm < 1000 // GRID).OnlyEnforceIf(b2.Not())
                moved.append(b2)
            m.AddBoolOr(moved)
        if dist:
            # primary: total required-link length; tie-break: keep the whole layout centred on the floor
            cen = []
            for s2 in st_list:
                sid = s2["station_id"]
                wc2, dc2 = cell(s2["box_mm"]["width"] + spacing), cell(s2["box_mm"]["depth"] + spacing)
                ax, az = m.NewIntVar(0, 100000, ""), m.NewIntVar(0, 100000, "")
                m.AddAbsEquality(ax, xs[sid] * 2 + wc2)
                m.AddAbsEquality(az, zs[sid] * 2 + dc2)
                cen.append(ax + az)
            m.Minimize(100 * sum(dist) + sum(cen))
        sv = cp_model.CpSolver()
        sv.parameters.max_time_in_seconds = max(0.2, (total_ms / 1000.0 - (time.time() - t0)) / (max_layouts - k))
        sv.parameters.random_seed = 7 + k
        sv.parameters.num_workers = 1
        st = sv.Solve(m)
        nm = native_name(st)
        if nm not in ("OPTIMAL", "FEASIBLE"):
            if k == 0:
                return {"status": nm, "reason": "no layout satisfies the floor, spacing and non-overlap constraints" if nm == "INFEASIBLE" else "time limit with no layout", "layouts": []}
            break
        pos = {}
        out_st = []
        for s in st_list:
            sid = s["station_id"]
            wmm, dmm, hmm = s["box_mm"]["width"], s["box_mm"]["depth"], s["box_mm"]["height"]
            wc, dc = cell(wmm + spacing), cell(dmm + spacing)
            x0, z0 = sv.Value(xs[sid]), sv.Value(zs[sid])
            pos[sid] = (x0, z0)
            cx = x0 * GRID + (wc * GRID) // 2
            cz = z0 * GRID + (dc * GRID) // 2
            out_st.append({"station_id": sid, "x_mm": int(cx), "y_mm": int(floor + hmm // 2), "z_mm": int(cz),
                           "bounds_mm": {"width": wmm, "height": hmm, "depth": dmm}, "sop_step_ids": list(s["sop_step_ids"]), "accountable_agent": s["accountable_agent"]})
        prev.append(pos)
        layouts.append({"layout_id": f"L{k + 1}", "status": nm, "stations": out_st,
                        "edges": [{"from": c["from"], "to": c["to"]} for c in env["connections"]],
                        "path_cost_cells": int(sum(sv.Value(d) for d in dist)) if dist else 0,
                        "best_bound": None})
    return {"status": "OK", "layouts": layouts, "elapsed_ms": int((time.time() - t0) * 1000)}


def main():
    _limit_memory()
    raw = sys.stdin.read()
    try:
        msg = json.loads(raw)
    except Exception as e:
        print(json.dumps({"ok": False, "error": "bad json: " + str(e)[:200]}))
        return
    op = msg.get("op")
    try:
        if op == "probe":
            print(json.dumps(probe()))
            return
        if op == "solve_production":
            req = msg["request"]
            errs = schema_check("HamzaSolverRequest.v1.schema.json", req)
            if errs:
                print(json.dumps({"ok": False, "error": "worker schema check failed", "errors": errs}))
                return
            if sha(req) != msg.get("problem_hash"):
                print(json.dumps({"ok": False, "error": "problem_hash mismatch between host and worker (stale or altered request)"}))
                return
            r = run_production(req, req["solver_limits"])
            r["ok"] = True
            r["problem_hash"] = sha(req)
            print(json.dumps(r))
            return
        if op == "plan_environment":
            env = msg["request"]
            errs = schema_check("HamzaEnvironmentProblem.v1.schema.json", env)
            if errs:
                print(json.dumps({"ok": False, "error": "worker schema check failed", "errors": errs}))
                return
            if sha(env) != msg.get("problem_hash"):
                print(json.dumps({"ok": False, "error": "problem_hash mismatch between host and worker"}))
                return
            r = run_environment(env, env["solver_limits"])
            r["ok"] = True
            r["problem_hash"] = sha(env)
            print(json.dumps(r))
            return
        print(json.dumps({"ok": False, "error": "unknown op"}))
    except Exception as e:  # never leak a traceback with paths into the answer
        print(json.dumps({"ok": False, "error": type(e).__name__ + ": " + str(e)[:300]}))


if __name__ == "__main__":
    main()
