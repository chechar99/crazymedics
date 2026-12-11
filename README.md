# Crazy Medics

Crazy Medics es un juego 3D de gestión hospitalaria para un jugador. Durante una guardia de 150 segundos debes clasificar emergencias, formar equipos con las especialidades correctas, iniciar tratamientos y resolver eventos inesperados sin perder la reputación del hospital.

**Jugar online:** [chechar99.github.io/crazymedics](https://chechar99.github.io/crazymedics/)

## Cómo jugar

El juego incluye un tutorial interactivo de cinco pasos. Puedes abrirlo desde la pantalla inicial o con el botón `?` durante la partida.

1. Selecciona una emergencia en la cola o toca su sala en el hospital 3D.
2. Asigna médicos, enfermería, cirugía o técnicos según los requisitos del caso.
3. Pulsa **Atender** antes de que termine el contador del paciente.
4. Mantén personal libre para casos críticos y resuelve los eventos de hospital.

La cámara puede rotarse arrastrando y acercarse con la rueda del ratón.

## Desarrollo local

```bash
npm install
npm run dev
```

La aplicación queda disponible en `http://127.0.0.1:4178`.

## Comandos

```bash
npm run build
npm run lint
npm run preview
```

## Tecnología

- React + TypeScript + Vite
- Three.js mediante React Three Fiber y Drei
- Tailwind CSS y componentes shadcn/ui
- Lucide para iconografía

## Publicación

Cada cambio en `main` ejecuta el workflow de GitHub Pages: instala las dependencias, genera `dist` y publica el juego. La configuración de Vite utiliza `/crazymedics/` como ruta base únicamente durante el build de producción.
# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
