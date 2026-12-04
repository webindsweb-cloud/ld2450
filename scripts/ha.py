#!/usr/bin/env python3
"""Minimal Home Assistant REST helper for Cursor Cloud Agents.

Requires secrets (or env vars):
  HA_URL    e.g. https://xxxx.ui.nabu.casa
  HA_TOKEN  Long-Lived Access Token from your HA profile

Usage:
  python3 scripts/ha.py ping
  python3 scripts/ha.py states [--domain light]
  python3 scripts/ha.py get light.soggiorno
  python3 scripts/ha.py services
  python3 scripts/ha.py call light turn_on --entity light.soggiorno
  python3 scripts/ha.py template "{{ states('sensor.temperatura') }}"
  python3 scripts/ha.py config
  python3 scripts/ha.py error-log
  python3 scripts/ha.py lovelace
  python3 scripts/ha.py automations
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any


def env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        print(
            f"Missing {name}. Add it as a Cursor environment secret "
            f"(or export it in this shell).",
            file=sys.stderr,
        )
        sys.exit(2)
    return value.rstrip("/")


def request(
    method: str,
    path: str,
    *,
    body: dict[str, Any] | None = None,
    timeout: float = 30.0,
) -> Any:
    url = f"{env('HA_URL')}{path}"
    data = None if body is None else json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {env('HA_TOKEN')}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read()
            if not raw:
                return None
            ctype = resp.headers.get("Content-Type", "")
            if "application/json" in ctype or raw[:1] in (b"{", b"["):
                return json.loads(raw.decode("utf-8"))
            return raw.decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        print(f"HTTP {exc.code} {exc.reason}: {detail}", file=sys.stderr)
        sys.exit(1)
    except urllib.error.URLError as exc:
        print(f"Connection failed: {exc.reason}", file=sys.stderr)
        print(
            "Check HA_URL (must be reachable from the internet) "
            "and that Home Assistant is online.",
            file=sys.stderr,
        )
        sys.exit(1)


def dump(data: Any) -> None:
    print(json.dumps(data, indent=2, ensure_ascii=False, default=str))


def cmd_ping(_: argparse.Namespace) -> None:
    dump(request("GET", "/api/"))


def cmd_config(_: argparse.Namespace) -> None:
    dump(request("GET", "/api/config"))


def cmd_states(args: argparse.Namespace) -> None:
    states = request("GET", "/api/states")
    if args.domain:
        prefix = f"{args.domain}."
        states = [s for s in states if str(s.get("entity_id", "")).startswith(prefix)]
    if args.q:
        needle = args.q.lower()
        states = [
            s
            for s in states
            if needle in str(s.get("entity_id", "")).lower()
            or needle in str((s.get("attributes") or {}).get("friendly_name", "")).lower()
        ]
    if args.summary:
        rows = []
        for s in states:
            attrs = s.get("attributes") or {}
            rows.append(
                {
                    "entity_id": s.get("entity_id"),
                    "state": s.get("state"),
                    "friendly_name": attrs.get("friendly_name"),
                }
            )
        dump(rows)
        return
    dump(states)


def cmd_get(args: argparse.Namespace) -> None:
    dump(request("GET", f"/api/states/{urllib.parse.quote(args.entity_id)}"))


def cmd_services(_: argparse.Namespace) -> None:
    dump(request("GET", "/api/services"))


def cmd_call(args: argparse.Namespace) -> None:
    payload: dict[str, Any] = {}
    if args.entity:
        payload["entity_id"] = args.entity
    if args.data:
        payload.update(json.loads(args.data))
    dump(
        request(
            "POST",
            f"/api/services/{urllib.parse.quote(args.domain)}/{urllib.parse.quote(args.service)}",
            body=payload,
        )
    )


def cmd_template(args: argparse.Namespace) -> None:
    result = request("POST", "/api/template", body={"template": args.template})
    if isinstance(result, str):
        print(result)
    else:
        dump(result)


def cmd_error_log(_: argparse.Namespace) -> None:
    print(request("GET", "/api/error_log"))


def cmd_lovelace(_: argparse.Namespace) -> None:
    dump(request("GET", "/api/lovelace/config"))


def cmd_automations(_: argparse.Namespace) -> None:
    states = request("GET", "/api/states")
    autos = [
        {
            "entity_id": s.get("entity_id"),
            "state": s.get("state"),
            "friendly_name": (s.get("attributes") or {}).get("friendly_name"),
            "last_triggered": (s.get("attributes") or {}).get("last_triggered"),
            "mode": (s.get("attributes") or {}).get("mode"),
            "current": (s.get("attributes") or {}).get("current"),
        }
        for s in states
        if str(s.get("entity_id", "")).startswith("automation.")
    ]
    dump(autos)


def cmd_history(args: argparse.Namespace) -> None:
    params = urllib.parse.urlencode({"filter_entity_id": args.entity_id})
    dump(request("GET", f"/api/history/period?{params}"))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Home Assistant REST helper")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("ping", help="Check API auth and reachability")
    p.set_defaults(func=cmd_ping)

    p = sub.add_parser("config", help="Show HA config summary")
    p.set_defaults(func=cmd_config)

    p = sub.add_parser("states", help="List entity states")
    p.add_argument("--domain", help="Filter by domain, e.g. light")
    p.add_argument("-q", "--q", help="Filter by entity_id / friendly_name substring")
    p.add_argument("--summary", action="store_true", help="Compact listing")
    p.set_defaults(func=cmd_states)

    p = sub.add_parser("get", help="Get one entity state")
    p.add_argument("entity_id")
    p.set_defaults(func=cmd_get)

    p = sub.add_parser("services", help="List available services")
    p.set_defaults(func=cmd_services)

    p = sub.add_parser("call", help="Call a service")
    p.add_argument("domain")
    p.add_argument("service")
    p.add_argument("--entity", help="entity_id")
    p.add_argument("--data", help="Extra JSON object merged into the payload")
    p.set_defaults(func=cmd_call)

    p = sub.add_parser("template", help="Render a Jinja template")
    p.add_argument("template")
    p.set_defaults(func=cmd_template)

    p = sub.add_parser("error-log", help="Fetch recent error log text")
    p.set_defaults(func=cmd_error_log)

    p = sub.add_parser("lovelace", help="Fetch Lovelace dashboard config")
    p.set_defaults(func=cmd_lovelace)

    p = sub.add_parser("automations", help="List automation entities")
    p.set_defaults(func=cmd_automations)

    p = sub.add_parser("history", help="Fetch state history for an entity")
    p.add_argument("entity_id")
    p.set_defaults(func=cmd_history)

    return parser


def main() -> None:
    args = build_parser().parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
