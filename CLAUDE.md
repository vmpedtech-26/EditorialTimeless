# Timeless Editorial

Editorial digital en funcionamiento. La app está en `timeless_app/` (Node + Express + Firestore). Render despliega solo desde `main` a https://timeless-editorial.onrender.com (el despliegue puede tardar 15 minutos).

Se habla con el usuario en español rioplatense.

## Reglas

- En ningún lugar visible (texto, título, descripción, sitio) se dice cómo se escribió un libro ni se menciona inteligencia artificial, modelos o herramientas. El autor es siempre "Timeless Editorial".
- Se trabaja como una editorial: plan, escritura, detector de prosa, lectura completa de corrección, legal, arte, marketing y comité. Ver `timeless_app/libros/LEEME_ANTIGRAVITY.md`.
- El comité editorial lo aprueba el usuario. Nunca se marca en `ficha.json` sin su sí para ese libro.
- No publicar (`--apply`), no hacer push ni cambiar datos en vivo sin su aprobación.
- El índice que ve el lector sale del campo `teaser` de `outline.json`: una frase que no revela la trama. `arc` es nota de escritura.
- Los libros deben ser atrapantes y sonar humanos. Antes de escribir los capítulos restantes, el usuario lee el capítulo 1.
- No usar `git add` sobre `Backups/` ni sobre `serviceAccountKey.json`.

## Comandos (dentro de `timeless_app/`)

- `npm test`: pruebas unitarias (24). Encadenar con `&&` antes de commitear.
- `node scripts/libro_prompt.js <libro> plan|<n>|resumen <n>`: encargo de escritura.
- `node scripts/libro_revisar.js <libro> [n]`: detector de prosa.
- `node scripts/libro_publicar.js <libro>`: simulacro; con `--apply` escribe en Firestore.

Publicar necesita la cuenta de servicio de Firebase (`serviceAccountKey.json`, que está solo en la Mac del usuario, o la variable `FIREBASE_SERVICE_ACCOUNT`). Sin ella se puede escribir y revisar, pero no publicar.

Al publicar un libro de adultos: subir primero `assets/covers/<id>.jpg` con git, esperar a que el sitio responda 200 y recién después `--apply`.

## Trampas

- `books` es legible por cualquier usuario con sesión; el texto completo va solo en `books_full`.
- Reescribir un libro con merge conserva campos viejos (`chapters`, `openingQuote`) en `books`.
- Al cambiar archivos de `assets/`, subir la versión de caché en `sw.js`.
- El detector no ve errores de continuidad: leer el libro completo antes de dar la ficha por hecha.

## Estado al 2026-12-16

Publicados (7): Pileta catorce, La casa de calle Moreno, Se deja constancia (`fb2`) y cuatro infantiles. Los 125 libros viejos están ocultos (`hidden: true`); no se reescriben.

En escritura: `el-hotel-fuera-de-temporada` («La diecisiete», serie de 6 episodios de 1.400 a 2.000 palabras, narra Tito). Plan y capítulo 1 hechos; falta que el usuario apruebe el tono.

Sin texto, con portada y marketing: `ocho-historias-de-barrio`, `el-arte-de-esperar`, `por-que-dormimos-lo-que-dormimos`.

Pendiente:
- Verificar con una cuenta con sesión: sección Kids, portadas, capítulo 1 sin suscripción.
- Borrar `chapters` de los documentos públicos viejos de `books` (requiere confirmar que el lector funciona).
- Del usuario: claves reales de dLocal y variables en Render (`DLOCAL_SANDBOX=false`, `PUBLIC_BASE_URL`, `NODE_ENV=production`), clave nueva de Gemini, secretos de GitHub `FIREBASE_SERVICE_ACCOUNT` y `BACKUP_PASSPHRASE`, revisión legal, redes y dominio.
