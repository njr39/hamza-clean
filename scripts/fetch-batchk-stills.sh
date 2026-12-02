#!/bin/bash
# 2 Dec 2026: the 11 Batch K stills were generated from 39's Higgsfield app credits (Soul 2.0, 16:9, 1.5k, ~0.12 credit each).
# This pulls them into the run folder on the Mac. Read-only on everything else.
cd "$(dirname "$0")/.." || exit 1
G=workspace/generations/CH-1796017155161/stills; mkdir -p "$G"
B=https://d8j0ntlcm91z4.cloudfront.net/user_3BzR114bDZdP3ZI6EO3ddxkdHQp
ok=0
while read id job f; do
  if curl -fsS -m 90 -o "$G/$id.png" "$B/$f"; then ok=$((ok+1)); echo "saved $id"; else echo "FAILED $id"; fi
done <<'E'
S01-A fca4a2a4-b297-4d0e-96f0-0fe94906de3d hf_20261202_094608_fca4a2a4-b297-4d0e-96f0-0fe94906de3d.png
S08-A d1fe6af4-cabc-47ce-9ce7-4511ec7f302a hf_20261202_094613_d1fe6af4-cabc-47ce-9ce7-4511ec7f302a.png
S02-A 57bf3d82-8806-41d5-b436-92494075fd8a hf_20261202_094607_57bf3d82-8806-41d5-b436-92494075fd8a.png
S09-A 565aa7a2-0faa-437f-a05e-105580e59f29 hf_20261202_094610_565aa7a2-0faa-437f-a05e-105580e59f29.png
S04-A a759c7c7-1ff3-4ade-9007-653457447cbd hf_20261202_094610_a759c7c7-1ff3-4ade-9007-653457447cbd.png
S06-A d4a90af9-4a2b-4dd1-91a5-7644202e1dc7 hf_20261202_094609_d4a90af9-4a2b-4dd1-91a5-7644202e1dc7.png
S03-A e7954f9e-f260-461c-b264-06ffb20d6aff hf_20261202_094610_e7954f9e-f260-461c-b264-06ffb20d6aff.png
S03-B b861c56d-e059-4746-8a13-0889373025a4 hf_20261202_094610_b861c56d-e059-4746-8a13-0889373025a4.png
S05-A 3343b890-c567-49ae-9dde-f38026910e17 hf_20261202_094609_3343b890-c567-49ae-9dde-f38026910e17.png
S05-B f7ae62b5-dada-45dd-b3ac-fc1e58af9058 hf_20261202_094608_f7ae62b5-dada-45dd-b3ac-fc1e58af9058.png
S07-A b018662f-3bbb-4047-adce-4e236a12134b hf_20261202_094608_b018662f-3bbb-4047-adce-4e236a12134b.png
E
echo "$ok of 11 stills saved in $G"
