#!/bin/bash
# usage: run.sh <dossier sources> [x] ; reconstruit les deux corps (x : refait aussi le corps de depart). Controle des tours : python measure.py <dossier sources> s2-male s2-female
D=$1; cd "$(dirname "$0")"; export PYTHONUTF8=1
for s in male female; do ( { [ -n "$2" ] && python build.py $D $s $D/b2-$s; python sculpt.py $D $D/b2-$s $s $D/s2-$s && node pack.mjs $D/s2-$s ../../public/models/$s.glb 130000; } > $D/run-$s.log 2>&1; tail -4 $D/run-$s.log; grep -E "ampleur|Error" $D/run-$s.log ) & done; wait
