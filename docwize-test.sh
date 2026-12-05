#!/bin/bash
# Run the whole server test suite with no network at all (Linux network namespace),
# so a test can never reach the internet and DNS answers are real "not found".
set -e
cd "$(dirname "$0")"
export JAVA_HOME="${JAVA_HOME:-/path/to/jdk-25}"
export PATH="$JAVA_HOME/bin:$PATH"
export STIRLING_FLAVOR=core
# Inside the namespace the user maps to root, so pin the real Gradle cache.
export GRADLE_USER_HOME=${GRADLE_USER_HOME:-$HOME/.gradle}
export JAVA_TOOL_OPTIONS="-Duser.home=$HOME"
exec unshare -rn sh -c 'ip link set lo up; exec ./gradlew test --offline -x spotlessApply -x spotlessJava --no-daemon --console=plain --continue "$@"' sh "$@"
