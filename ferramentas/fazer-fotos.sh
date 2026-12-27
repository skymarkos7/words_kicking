#!/bin/bash
# Refaz as fotos da sala (uns 50 minutos em 4 núcleos). Pode parar e chamar de novo: o que já existe não é refeito.
#   pip install bpy==5.2.6 numpy pillow     (Python 3.13)
#   bash ferramentas/fazer-fotos.sh fotos
set -e; cd "$(dirname "$0")/.."; F=${1:-fotos}; PY=${PYTHON:-python3}
nos() { $PY -c "print(','.join(['tv:%d'%i for i in range(20)]+['front:%d'%i for i in range($1)]))"; }
for q in l p; do
  if [ $q = l ]; then W=3200; w=640; n=21; else W=1440; w=320; n=24; fi
  $PY ferramentas/render.py --cam $q --luz "$(nos $n)" --w $w --spp 128 --saida "$F/nos" --pular
  $PY ferramentas/render.py --cam $q --luz mask,depth,tv,lamp,front,fill --w $W --spp 144 --saida "$F" --pular
done
$PY ferramentas/juntar.py "$F" "$F/nos" img js/medidas.js 88
