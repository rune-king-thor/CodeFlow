# CodeFlow

A premium multi-language code editor and compiler for Android.

Write code on your phone, add input values in the underlined blanks on each
`scanf` / `cin` / `input()` line, tap Run, and see the program output in a
boxed panel. Editing and projects work offline; running code calls public
execution sandboxes (Wandbox, Judge0 for Kotlin, Piston fallback), so Run
needs internet. Do not paste secrets into code you run.

Supported: C, C++, Python, Java, JavaScript, TypeScript, C#, PHP, Go, Rust,
Kotlin, SQL, and HTML/CSS live preview.

## Download

The APK is compiled by GitHub Actions from the source in this repository —
no pre-built APK is uploaded. Get the latest build here:

**[Download CodeFlow.apk](https://github.com/rune-king-thor/CodeFlow/releases/download/latest/CodeFlow.apk)**

Android may ask you to allow installing from your browser/files app.
The APK is debug-signed for sideloading, not a Play Store release.

## Build it yourself

Needs JDK 17, Node 20, and Android SDK platform 34 + build-tools 34.

```bash
cd web && npm ci && node build-web.mjs   # bundles the IDE into ../assets
cd .. && bash build.sh                    # produces dist/CodeFlow.apk
```

`build.sh` uses `ANDROID_HOME` / `ANDROID_SDK_ROOT` and `JAVA_HOME` when set,
generates the launcher icons from `icon.svg` (needs `rsvg-convert`), and
creates a local debug keystore if one does not exist. Keystores, build
output, `node_modules`, and generated `assets/` / `res/` are git-ignored and
never committed.
