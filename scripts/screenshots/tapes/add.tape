Output ".screenshots/add.gif"
Set Width 1400
Set Height 1060
Source "scripts/screenshots/tapes/setup.tape"
Set TypingSpeed 4ms
Type "gdec add"
Enter
Sleep 2500ms
Down
Sleep 200ms
Screenshot ".screenshots/add-type.png"
Escape
Sleep 500ms
Type "gdec add -t public-speaking -T 'Agents in the terminal with Gemini and ADK' -D 'Live demos of coding agents that run in the terminal, built with the Gemini API and the Agent Development Kit. Recorded at DevFest.' -d 2026-11-14 -e Hybrid -C 'United States' -Y 'San Francisco' --city-state California -a 420 -i 260 -u https://example.com/devfest-sf-2026 -g 'AI - Gemini,AI - Agent Development Kit (ADK)'"
Enter
Sleep 2500ms
Tab 6
Sleep 400ms
Screenshot ".screenshots/add.png"
Tab 5
Enter
Sleep 300ms
Type "build"
Sleep 200ms
Space
Sleep 200ms
Backspace 5
Type "web"
Down 2
Space
Sleep 400ms
Screenshot ".screenshots/add-tags.png"
Enter
Sleep 200ms
Ctrl+S
Sleep 300ms
Type "y"
Sleep 900ms
Screenshot ".screenshots/add-done.png"
Sleep 300ms
Type "x"
Sleep 800ms
