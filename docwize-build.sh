#!/bin/bash
# Build the DocWize core jar (MIT core only) on the box.
set -e
cd "$(dirname "$0")"
export JAVA_HOME="${JAVA_HOME:-/path/to/jdk-25}"
export PATH="$JAVA_HOME/bin:$PATH"
export STIRLING_FLAVOR=core
# Drop old screen files left in the server's static folder by earlier builds
# (they are git-ignored build output), so the jar only carries this build.
git clean -fdXq app/core/src/main/resources/static
./gradlew :stirling-pdf:bootJar -PbuildWithFrontend=true -PjpdfiumPlatforms=${JPDFIUM_PLATFORMS:-auto} -x test -x spotlessApply -x spotlessJava --no-daemon --console=plain "$@"
ls -la app/core/build/libs/
