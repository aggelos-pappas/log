import os
import sys

from controlService.hostedFly import FlyError, FlyMachines


def main(argv: list[str]) -> int:
    if len(argv) != 1 or not argv[0].strip():
        print("usage: rollHosted.py <image>", file=sys.stderr)
        return 2
    token = os.environ.get("FLY_API_TOKEN", "").strip()
    if not token:
        print("FLY_API_TOKEN is not set", file=sys.stderr)
        return 2
    image = argv[0].strip()
    fly = FlyMachines(token, os.environ.get("FLY_ORG", "").strip() or "personal")
    apps = fly.hosted_apps()
    print(f"{len(apps)} hosted workspace app(s) to move to {image}", flush=True)
    failed = 0
    for app in apps:
        try:
            for machineId, outcome in fly.roll_image(app, image):
                print(f"{app} {machineId}: {outcome}", flush=True)
        except FlyError as error:
            failed += 1
            print(f"{app}: rollFailed {error}", flush=True)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
