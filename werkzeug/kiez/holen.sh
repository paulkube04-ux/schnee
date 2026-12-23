#!/bin/bash
# Holt alle Eingangsdaten vom Geoportal Berlin (dl-de/zero-2.0) nach $1 (Standard /tmp/geo2). Dauert ein bis zwei Minuten.
Z=${1:-/tmp/geo2}; mkdir -p "$Z"; cd "$Z" || exit 1
export B="391000,5820000,395500,5823900,urn:ogc:def:crs:EPSG::25833"
hol() { curl -sf -m 300 -o "${1#*:}.json" "https://gdi.berlin.de/services/wfs/${1%%:*}?service=WFS&version=2.0.0&request=GetFeature&typeNames=$1&outputFormat=application/json&srsName=EPSG:25833&bbox=$B" || echo "fehlt: $1"; }
export -f hol
S=strassenbefahrung
printf '%s\n' baumbestand:strassenbaeume baumbestand:anlagenbaeume beleuchtung:beleuchtung denkmale:denkmale ua_gebaeudealter:ua_gebaeudealter_baualter alkis_gebaeude:gebaeude \
  $S:ao_gebaeudeeingang $S:ag_werbesaeule $S:af_wasserpumpen_brunnen $S:br_fahrgastunterstand $S:ak_briefkasten $S:ad_uhr \
  | xargs -P6 -I{} bash -c 'hol {}'
