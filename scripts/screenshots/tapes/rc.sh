# Sourced by setup.tape inside the VHS shell, which starts in the repo root.
ROOT=$PWD
export PS1='\[\e[38;2;139;147;161m\]~/projects \[\e[38;2;66;133;244m\]❯\[\e[0m\] '
export COLORTERM=truecolor ADVOCU_TOKEN=fake GDEC_API_URL=http://127.0.0.1:4851 GDEC_CONFIG_DIR=$ROOT/.screenshots/config
export BASH_SILENCE_DEPRECATION_WARNING=1
gdec() { node "$ROOT/dist/index.js" "$@"; }
cd "$ROOT/scripts/screenshots/demo"
clear
