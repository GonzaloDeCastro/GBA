# Pampa Salvaje

Juego de aventura para el navegador: recorré una Argentina estilizada, hablá con la gente, entrá a las casas
y armá tu equipo de fauna autóctona (hornero, carpincho, ñandú, guanaco, yaguareté, zorro pampeano,
pingüino, cóndor, vizcacha y tero).

Empezás eligiendo tu primer compañero en la Veterinaria: **Perro, Gato o Cotorra**.

**Jugar online:** https://gonzalodecastro.github.io/GBA/

## Controles

| Tecla | Acción |
|---|---|
| Flechas | Moverse |
| X / Espacio | Hablar / aceptar |
| Z / Esc | Volver (mantener Z: correr) |
| Enter | Equipo y fauna |
| M | Mapa de Argentina |
| A o H | Ayuda |
| N | Sonido sí/no |

La partida se guarda sola en el navegador.

## Cómo está hecho

HTML + canvas, sin dependencias ni imágenes: todo el arte se dibuja por código (`js/arte.js`)
y la música se sintetiza en el momento (`js/sonido.js`). Para jugar en local alcanza con abrir `index.html`.

Antes era un juego de Game Boy Advance; esa versión quedó en el historial de este repositorio.
