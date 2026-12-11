# Studelyx native calculator bridge

Studelyx keeps its React interface and talks to a separate native executable named
`StudyFlow.CalculatorEngine.exe` over line-delimited JSON on standard input/output.

The executable is built from Microsoft's open-source Calculator `CalcManager/CEngine`
sources (MIT license). It is kept outside Electron's ASAR archive and copied to the
installed application through `extraResources`.

Protocol version 1 request:

```json
{"protocol":1,"action":"evaluate","mode":"standard","expression":"(25+15)*2"}
```

Response:

```json
{"ok":true,"result":"80","expression":"(25+15)*2","engine":"Microsoft CalculatorEngine"}
```

If the executable is absent, does not understand a newer expression, or returns an error,
StudyFlow automatically uses its safe JavaScript evaluator. Web and mobile builds therefore
keep working and a missing native dependency cannot block application startup.

## Build

Run `build.ps1` after installing Visual Studio 2022 Build Tools with the C++ workload.
The executable is written directly to `bin` and is automatically included by the Windows
installer.

The vendored engine source is from Microsoft's MIT-licensed Calculator repository.
Microsoft's license is stored in `vendor/MICROSOFT-CALCULATOR-LICENSE.txt`.
