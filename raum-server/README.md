# Schneetreiben online (Prototyp)

Erster Schritt zum Online-Spiel: Wer das Spiel mit demselben Raumcode öffnet (`…/?raum=KIEZ42`), sieht die anderen fahren.

- `worker.js`: der Raum-Server. Ein kleiner Verteiler pro Raumcode (Cloudflare Workers, ein Durable Object pro Raum). Er kennt das Spiel nicht, er reicht nur Positionen weiter. Höchstens 8 Fahrer pro Raum.
- `wrangler.toml`: Einstellungen dafür.
- Im Spiel (`index.html`, Abschnitt „online“): `NET_URL` ist leer, damit ist alles aus. Niemand merkt etwas davon, bis dort eine Server-Adresse steht.

## Lokal ausprobieren

    npx wrangler dev --config raum-server/wrangler.toml        # Server auf ws://localhost:8787
    npx serve .                                           # das Spiel, z. B. auf http://localhost:3000

Dann in zwei Browserfenstern `http://localhost:3000/?raum=TEST1&srv=ws://localhost:8787` öffnen und jeweils eine Nacht starten.
(`srv=` wird nur für localhost angenommen.)

## Noch nicht geteilt

Geld, Aufträge, Polizei, Verkehr und Passanten hat jeder für sich. Zusammenstöße zwischen Spielern: jeder weicht auf seinem eigenen Bildschirm aus, Schaden gibt es dabei noch keinen.
