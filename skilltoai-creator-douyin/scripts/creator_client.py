#!/usr/bin/env python3
"""Local Douyin capture normalizer and SkillTo Creator API/MCP client."""

from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import os
import sqlite3
import subprocess
import sys
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path


SCHEMA = "douyin-v2"
UUID_NAMESPACE = uuid.uuid5(uuid.NAMESPACE_URL, "skillto.ai/douyin-import")


def now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def uid() -> str:
    return str(uuid.uuid4())


def stable_uuid(*parts: object) -> str:
    return str(uuid.uuid5(UUID_NAMESPACE, "|".join(str(part) for part in parts)))


def rate(value: object) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number / 100 if number > 1 else number


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def read_json(path: Path, default):
    if not path.is_file():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def load_project_env() -> None:
    """Load non-secret URL settings from the installed project/Skill .env files."""
    script_path = Path(__file__).resolve()
    candidates = [
        script_path.parents[2] / ".env",
        script_path.parents[1] / ".env",
        Path.cwd() / ".env",
    ]
    for path in candidates:
        if not path.is_file():
            continue
        for raw_line in path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def api_base() -> str:
    mode = os.environ.get("SKILLTO_ENV", "production").strip().lower()
    if mode in {"test", "local", "debug", "wsl2"}:
        value = os.environ.get("SKILLTO_WSL2_TEST_BASE_URL", "").strip()
        if not value or "test.example.invalid" in value:
            raise RuntimeError("SKILLTO_WSL2_TEST_BASE_URL is required for test/debug; ask the user for it and save it in the project .env")
    else:
        value = os.environ.get("SKILLTO_PRODUCTION_BASE_URL", "").strip() or os.environ.get("SKILLTO_CREATOR_API_BASE_URL", "").strip() or "https://www.skillto.ai"
    return value.rstrip("/")


def api_key() -> str:
    key = os.environ.get("SKILLTO_CREATOR_API_KEY", "").strip()
    if not key.startswith("skap_"):
        raise RuntimeError("SKILLTO_CREATOR_API_KEY with skap_ prefix is required")
    return key


def request(method: str, path: str, body=None):
    data = None if body is None else json.dumps(body, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        api_base() + path,
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {api_key()}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as response:
            raw = response.read().decode("utf-8")
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Creator API HTTP {exc.code}: {exc.read().decode('utf-8', errors='ignore')}") from exc


def unwrap_api_response(response):
    if isinstance(response, dict):
        if response.get("success") is False:
            raise RuntimeError(str(response.get("message") or "creator api request failed"))
        if "data" in response:
            return response["data"]
    return response


def multipart_upload(path: str, fields: dict[str, str], file_field: str, filename: str, content_type: str, content: bytes):
    boundary = f"----skillto-{uuid.uuid4().hex}"
    body = bytearray()
    for key, value in fields.items():
        body.extend(f"--{boundary}\r\n".encode("utf-8"))
        body.extend(f'Content-Disposition: form-data; name="{key}"\r\n\r\n'.encode("utf-8"))
        body.extend(str(value).encode("utf-8"))
        body.extend(b"\r\n")
    body.extend(f"--{boundary}\r\n".encode("utf-8"))
    body.extend(
        f'Content-Disposition: form-data; name="{file_field}"; filename="{filename}"\r\n'.encode("utf-8")
    )
    body.extend(f"Content-Type: {content_type}\r\n\r\n".encode("utf-8"))
    body.extend(content)
    body.extend(b"\r\n")
    body.extend(f"--{boundary}--\r\n".encode("utf-8"))
    req = urllib.request.Request(
        api_base() + path,
        data=bytes(body),
        method="POST",
        headers={
            "Authorization": f"Bearer {api_key()}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=600) as response:
            raw = response.read().decode("utf-8")
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Creator API HTTP {exc.code}: {exc.read().decode('utf-8', errors='ignore')}") from exc


def download_url(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=120) as response:
        return response.read()


def extract_works(source_root: Path):
    works_path = source_root / "api-capture" / "works_list_xhr.json"
    detail_path = source_root / "api-capture" / "work_detail_xhr.json"
    all_item_mget_path = source_root / "api-capture" / "all_item_mget.json"
    trend_path = source_root / "api-capture" / "all_metric_trends.json"
    curve_path = source_root / "api-capture" / "all_diagnostic_curves.json"

    works = read_json(works_path, [])
    detail = read_json(detail_path, [])
    detail += read_json(all_item_mget_path, [])
    trends = read_json(trend_path, [])
    curves = read_json(curve_path, [])

    payload = max(
        (row["body"] for row in works if isinstance(row, dict) and "/janus/douyin/creator/pc/work_list" in row.get("url", "")),
        key=lambda item: len(item.get("aweme_list", [])),
    )

    detail_items: dict[str, dict] = {}
    for row in detail:
        if not isinstance(row, dict):
            continue
        body = row.get("body") or {}
        for item in body.get("items", []) if isinstance(body, dict) else []:
            if isinstance(item, dict) and item.get("id"):
                detail_items[str(item["id"])] = item

    return payload.get("aweme_list", []), detail_items, trends, curves


def pick_cover_url(work: dict, detail_item: dict) -> str:
    candidates = [
        (detail_item.get("cover") if isinstance(detail_item, dict) else None),
        work.get("cover"),
        work.get("Cover"),
        (detail_item.get("origin_cover") if isinstance(detail_item, dict) else None),
    ]
    for candidate in candidates:
        if not isinstance(candidate, dict):
            continue
        urls = candidate.get("url_list") or []
        for url in urls:
            if isinstance(url, str) and url.strip():
                return url.strip()
    return ""


def pick_title(work: dict, detail_item: dict) -> str:
    candidates = [
        detail_item.get("description") if isinstance(detail_item, dict) else None,
        detail_item.get("title") if isinstance(detail_item, dict) else None,
        work.get("item_title"),
        work.get("desc"),
        work.get("description"),
    ]
    for candidate in candidates:
        if isinstance(candidate, str) and candidate.strip():
            return candidate.strip().replace("\n", " ")[:200]
    return "未命名作品"


def epoch_seconds(value: object) -> int:
    if value is None:
        return 0
    try:
        number = float(value)
        return int(number / 1000 if number > 10_000_000_000 else number)
    except (TypeError, ValueError):
        text = str(value).strip()
        if not text:
            return 0
        try:
            return int(datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp())
        except ValueError:
            return 0


def build_sqlite_batch(source_root: Path, account_uuid: str, douyin_account_id: str, account_name: str):
    """Build the full UUID-keyed batch from the source project's SQLite store."""
    db_path = source_root / "short_video_data.sqlite3"
    uri = f"file:{db_path.as_posix()}?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    conn.row_factory = sqlite3.Row
    try:
        videos = conn.execute("select * from video where deleted_at is null order by published_at desc").fetchall()
        snapshots = conn.execute("select * from video_metric_snapshot where deleted_at is null").fetchall()
        curves = conn.execute("select * from curve").fetchall()
        curve_points = conn.execute("select * from curve_point").fetchall()
        trends = conn.execute("select * from metric_trend").fetchall()
        trend_points = conn.execute("select * from metric_trend_point").fetchall()
        transcript_lines = conn.execute("select * from video_transcript_line").fetchall()
    finally:
        conn.close()

    batch_uuid = stable_uuid("batch", source_root.as_posix(), douyin_account_id)
    device_uuid = stable_uuid("device", source_root.as_posix(), douyin_account_id)
    mutations: list[dict] = []
    video_rows: list[dict] = []
    video_uuid_by_source = {str(row["video_id"]): stable_uuid("video", account_uuid, row["source_video_id"]) for row in videos}
    curve_points_by_id: dict[str, list[dict]] = {}
    for point in curve_points:
        curve_points_by_id.setdefault(str(point["curve_id"]), []).append({"time_s": int(point["time_s"]), "metric_value": point["metric_value"]})
    trend_points_by_id: dict[str, list[dict]] = {}
    for point in trend_points:
        trend_points_by_id.setdefault(str(point["trend_id"]), []).append({"point_time": point["point_time"], "metric_value": point["metric_value"]})

    for row in videos:
        source_video_id = str(row["source_video_id"] or "").strip()
        if not source_video_id:
            continue
        video_uuid = video_uuid_by_source[str(row["video_id"])]
        cover_url = str(row["cover_url"] or "")
        video_rows.append({"source_video_id": source_video_id, "video_uuid": video_uuid, "cover_url": cover_url, "title": row["title"] or "未命名作品"})
        mutations.append({
            "mutation_uuid": stable_uuid("mutation", "video", video_uuid, "upsert"),
            "entity_uuid": video_uuid, "entity_type": "video", "operation": "upsert", "row_version": int(row["row_version"] or 1), "occurred_at": epoch_seconds(row["updated_at"]),
            "payload": {"video_uuid": video_uuid, "account_uuid": account_uuid, "source_video_id": source_video_id, "title": row["title"] or "未命名作品", "duration_ms": int(row["duration_ms"] or 0), "published_at": epoch_seconds(row["published_at"]), "cover_url": cover_url},
        })

    for row in snapshots:
        video_uuid = video_uuid_by_source.get(str(row["video_id"]))
        if not video_uuid:
            continue
        snapshot_uuid = stable_uuid("snapshot", account_uuid, row["snapshot_id"])
        mutations.append({
            "mutation_uuid": stable_uuid("mutation", "metric_snapshot", snapshot_uuid, "upsert"), "entity_uuid": snapshot_uuid, "entity_type": "metric_snapshot", "operation": "upsert", "row_version": int(row["row_version"] or 1), "occurred_at": epoch_seconds(row["updated_at"]),
            "payload": {"snapshot_uuid": snapshot_uuid, "account_uuid": account_uuid, "video_uuid": video_uuid, "collected_at": epoch_seconds(row["collected_at"]), "granularity": row["granularity"] or "total", "views": int(row["views"] or 0), "bounce_2s_rate": row["bounce_2s_rate"], "completion_rate": row["complete_5s_rate"], "follow_rate": row["follow_rate"], "engagement_rate": row["engagement_rate"], "favorite_rate": row["favorite_rate"], "like_rate": row["like_rate"], "share_rate": row["share_rate"], "comment_rate": row["comment_rate"]},
        })

    for row in curves:
        video_uuid = video_uuid_by_source.get(str(row["video_id"]))
        if not video_uuid:
            continue
        curve_uuid = stable_uuid("curve", account_uuid, row["curve_id"])
        mutations.append({"mutation_uuid": stable_uuid("mutation", "curve", curve_uuid, "upsert"), "entity_uuid": curve_uuid, "entity_type": "curve", "operation": "upsert", "row_version": 1, "occurred_at": epoch_seconds(row["collected_at"]), "payload": {"curve_uuid": curve_uuid, "account_uuid": account_uuid, "video_uuid": video_uuid, "metric_type": row["metric_type"], "collected_at": epoch_seconds(row["collected_at"]), "duration_ms": int(row["duration_ms"] or 0), "points": curve_points_by_id.get(str(row["curve_id"]), [])}})

    for row in trends:
        video_uuid = video_uuid_by_source.get(str(row["video_id"]))
        if not video_uuid:
            continue
        trend_uuid = stable_uuid("trend", account_uuid, row["trend_id"])
        mutations.append({"mutation_uuid": stable_uuid("mutation", "trend", trend_uuid, "upsert"), "entity_uuid": trend_uuid, "entity_type": "trend", "operation": "upsert", "row_version": 1, "occurred_at": epoch_seconds(row["collected_at"]), "payload": {"trend_uuid": trend_uuid, "account_uuid": account_uuid, "video_uuid": video_uuid, "metric_type": row["metric_type"], "collected_at": epoch_seconds(row["collected_at"]), "points": trend_points_by_id.get(str(row["trend_id"]), [])}})

    for row in transcript_lines:
        video_uuid = video_uuid_by_source.get(str(row["video_id"]))
        if not video_uuid:
            continue
        entity_uuid = stable_uuid("transcript", account_uuid, row["video_id"], row["source"], row["line_index"])
        mutations.append({"mutation_uuid": stable_uuid("mutation", "transcript_line", entity_uuid, "upsert"), "entity_uuid": entity_uuid, "entity_type": "transcript_line", "operation": "upsert", "row_version": 1, "occurred_at": epoch_seconds(row["updated_at"]), "payload": {"video_uuid": video_uuid, "source": row["source"], "line_index": int(row["line_index"]), "start_s": row["start_s"], "end_s": row["end_s"], "text": row["text"]}})

    return {"batch_uuid": batch_uuid, "client_device_uuid": device_uuid, "schema_version": SCHEMA, "base_cursor": source_root.name, "mutations": mutations}, video_rows


def build_batch(source_root: Path, account_uuid: str, douyin_account_id: str, account_name: str):
    works, detail_items, trends, curves = extract_works(source_root)
    batch_uuid = stable_uuid("batch", source_root.as_posix(), douyin_account_id)
    device_uuid = stable_uuid("device", source_root.as_posix(), douyin_account_id)
    batch_mutations: list[dict] = []
    video_rows: list[dict] = []

    now_ms = int(datetime.now(timezone.utc).timestamp() * 1000)
    for work in works:
        if not isinstance(work, dict):
            continue
        source_video_id = str(work.get("aweme_id") or work.get("id") or "").strip()
        if not source_video_id:
            continue
        detail_item = detail_items.get(source_video_id, {})
        video_uuid = stable_uuid("video", account_uuid, source_video_id)
        snapshot_uuid = stable_uuid("snapshot", account_uuid, source_video_id)
        metrics = {}
        if isinstance(detail_item, dict):
            metrics = detail_item.get("metrics") or {}
        if not metrics:
            metrics = work.get("statistics") or work.get("metrics") or {}
        cover_url = pick_cover_url(work, detail_item)
        title = pick_title(work, detail_item)
        duration_ms = int(float(work.get("duration") or 0))
        published_at = int(work.get("create_time") or 0)
        video_rows.append(
            {
                "source_video_id": source_video_id,
                "video_uuid": video_uuid,
                "cover_url": cover_url,
                "title": title,
            }
        )
        batch_mutations.append(
            {
                "mutation_uuid": stable_uuid("mutation", "video", video_uuid, "upsert"),
                "entity_uuid": video_uuid,
                "entity_type": "video",
                "operation": "upsert",
                "row_version": 1,
                "occurred_at": int(datetime.now(timezone.utc).timestamp() * 1000),
                "payload": {
                    "video_uuid": video_uuid,
                    "account_uuid": account_uuid,
                    "source_video_id": source_video_id,
                    "title": title,
                    "duration_ms": duration_ms,
                    "published_at": published_at,
                    "cover_url": cover_url,
                },
            }
        )
        batch_mutations.append(
            {
                "mutation_uuid": stable_uuid("mutation", "metric_snapshot", snapshot_uuid, "upsert"),
                "entity_uuid": snapshot_uuid,
                "entity_type": "metric_snapshot",
                "operation": "upsert",
                "row_version": 1,
                "occurred_at": int(datetime.now(timezone.utc).timestamp() * 1000),
                "payload": {
                    "snapshot_uuid": snapshot_uuid,
                    "account_uuid": account_uuid,
                    "video_uuid": video_uuid,
                    "collected_at": now_ms,
                    "granularity": "total",
                    "views": int(metrics.get("view_count") or metrics.get("play_count") or 0),
                    "average_play_duration_ms": int(float(metrics.get("avg_view_second") or 0) * 1000),
                    "completion_rate": rate(metrics.get("completion_rate_5s") or metrics.get("completion_rate")),
                    "playback_share": rate(metrics.get("avg_view_proportion") or metrics.get("fan_view_proportion")),
                    "bounce_2s_rate": rate(metrics.get("bounce_rate_2s")),
                    "like_rate": rate(metrics.get("like_rate")),
                    "comment_rate": rate(metrics.get("comment_rate")),
                    "share_rate": rate(metrics.get("share_rate")),
                    "favorite_rate": rate(metrics.get("favorite_rate")),
                    "follow_rate": rate(metrics.get("subscribe_rate")),
                    "engagement_rate": rate(
                        metrics.get("engagement_rate")
                        or (
                            float(metrics.get("like_rate") or 0)
                            + float(metrics.get("comment_rate") or 0)
                            + float(metrics.get("share_rate") or 0)
                            + float(metrics.get("favorite_rate") or 0)
                        )
                    ),
                },
            }
        )

    return {
        "batch_uuid": batch_uuid,
        "client_device_uuid": device_uuid,
        "schema_version": SCHEMA,
        "base_cursor": source_root.name,
        "mutations": batch_mutations,
    }, video_rows


def ensure_account(account_name: str, douyin_account_id: str, account_uuid: str | None = None) -> str:
    rows = unwrap_api_response(request("GET", "/api/skillto-v2/creator-agent/douyin/accounts"))
    accounts = rows.get("accounts", []) if isinstance(rows, dict) else []
    for row in accounts:
        if str(row.get("douyin_account_id")) == douyin_account_id:
            patched = unwrap_api_response(request(
                "PATCH",
                f"/api/skillto-v2/creator-agent/douyin/accounts/{row['account_uuid']}",
                {"account_name": account_name, "douyin_account_id": douyin_account_id},
            ))
            return str((patched or {}).get("account_uuid") or row["account_uuid"])
    created = unwrap_api_response(request(
        "POST",
        "/api/skillto-v2/creator-agent/douyin/accounts",
        {
            "account_uuid": account_uuid or stable_uuid("account", douyin_account_id),
            "account_name": account_name,
            "douyin_account_id": douyin_account_id,
        },
    ))
    return str(created.get("account_uuid"))


def upload_media(account_uuid: str, video_uuid: str, kind: str, file_path: Path, *, download_url_value: str = ""):
    if download_url_value:
        content = download_url(download_url_value)
        file_name = Path(download_url_value.split("?", 1)[0]).name or file_path.name
        mime_type = mimetypes.guess_type(file_name)[0] or "application/octet-stream"
    else:
        content = file_path.read_bytes()
        file_name = file_path.name
        mime_type = mimetypes.guess_type(file_path.name)[0] or "application/octet-stream"
    payload = multipart_upload(
        "/api/skillto-v2/creator-agent/douyin/media",
        {"account_uuid": account_uuid, "video_uuid": video_uuid, "kind": kind},
        "file",
        file_name,
        mime_type,
        content,
    )
    print(json.dumps({"kind": kind, "file": file_name, "media": payload}, ensure_ascii=False))


def normalize(args):
    root = Path(args.capture_dir)
    works, detail_items, _, _ = extract_works(root)
    account_uuid = args.account_uuid or uid()
    mutations = []
    source_name = root.name
    for work in works:
        if not isinstance(work, dict):
            continue
        source_video_id = str(work.get("aweme_id") or work.get("id") or "")
        if not source_video_id:
            continue
        detail_item = detail_items.get(source_video_id, {})
        video_uuid = stable_uuid("video", account_uuid, source_video_id)
        snapshot_uuid = stable_uuid("snapshot", account_uuid, source_video_id)
        metrics = detail_item.get("metrics") or work.get("statistics") or {}
        mutations.append(
            {
                "mutation_uuid": stable_uuid("mutation", "video", video_uuid, "upsert"),
                "entity_uuid": video_uuid,
                "entity_type": "video",
                "operation": "upsert",
                "row_version": 1,
                "occurred_at": int(datetime.now(timezone.utc).timestamp() * 1000),
                "payload": {
                    "video_uuid": video_uuid,
                    "account_uuid": account_uuid,
                    "source_video_id": source_video_id,
                    "title": pick_title(work, detail_item),
                    "duration_ms": int(float(work.get("duration") or 0)),
                    "published_at": int(work.get("create_time") or 0),
                    "cover_url": pick_cover_url(work, detail_item),
                },
            }
        )
        mutations.append(
            {
                "mutation_uuid": stable_uuid("mutation", "metric_snapshot", snapshot_uuid, "upsert"),
                "entity_uuid": snapshot_uuid,
                "entity_type": "metric_snapshot",
                "operation": "upsert",
                "row_version": 1,
                "occurred_at": int(datetime.now(timezone.utc).timestamp() * 1000),
                "payload": {
                    "snapshot_uuid": snapshot_uuid,
                    "account_uuid": account_uuid,
                    "video_uuid": video_uuid,
                    "collected_at": int(datetime.now(timezone.utc).timestamp() * 1000),
                    "granularity": "total",
                    "views": int(metrics.get("view_count") or metrics.get("play_count") or 0),
                    "average_play_duration_ms": int(float(metrics.get("avg_view_second") or 0) * 1000),
                    "completion_rate": rate(metrics.get("completion_rate_5s") or metrics.get("completion_rate")),
                    "playback_share": rate(metrics.get("avg_view_proportion") or metrics.get("fan_view_proportion")),
                    "bounce_2s_rate": rate(metrics.get("bounce_rate_2s")),
                    "like_rate": rate(metrics.get("like_rate")),
                    "comment_rate": rate(metrics.get("comment_rate")),
                    "share_rate": rate(metrics.get("share_rate")),
                    "favorite_rate": rate(metrics.get("favorite_rate")),
                    "follow_rate": rate(metrics.get("subscribe_rate")),
                    "engagement_rate": rate(
                        metrics.get("engagement_rate")
                        or (
                            float(metrics.get("like_rate") or 0)
                            + float(metrics.get("comment_rate") or 0)
                            + float(metrics.get("share_rate") or 0)
                            + float(metrics.get("favorite_rate") or 0)
                        )
                    ),
                },
            }
        )

    batch = {
        "batch_uuid": args.batch_uuid or stable_uuid("batch", root.as_posix(), source_name),
        "client_device_uuid": args.device_uuid or stable_uuid("device", root.as_posix(), source_name),
        "schema_version": SCHEMA,
        "base_cursor": args.base_cursor,
        "mutations": mutations,
    }
    Path(args.output).write_text(json.dumps(batch, ensure_ascii=False, indent=2), encoding="utf-8")
    print(args.output)


def media_manifest(args):
    root = Path(args.media_dir)
    rows = []
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        suffix = path.suffix.lower()
        if suffix not in {".mp4", ".mov", ".m4v", ".jpg", ".jpeg", ".png", ".webp", ".srt", ".vtt"}:
            continue
        row = {
            "media_uuid": uid(),
            "kind": "video"
            if suffix in {".mp4", ".mov", ".m4v"}
            else "subtitle"
            if suffix in {".srt", ".vtt"}
            else "cover_image",
            "file_name": path.name,
            "mime_type": mimetypes.guess_type(path.name)[0] or "application/octet-stream",
            "size_bytes": path.stat().st_size,
            "sha256": sha256_file(path),
        }
        try:
            probe = subprocess.run(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-show_entries",
                    "format=duration:stream=width,height",
                    "-of",
                    "json",
                    str(path),
                ],
                capture_output=True,
                text=True,
                timeout=10,
            )
            row["probe"] = json.loads(probe.stdout) if probe.returncode == 0 and probe.stdout.strip() else None
        except (FileNotFoundError, subprocess.SubprocessError):
            row["probe"] = None
        rows.append(row)
    Path(args.output).write_text(json.dumps({"schema_version": SCHEMA, "media": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(args.output)


def sync(args):
    batch = json.loads(Path(args.batch).read_text(encoding="utf-8"))
    print(json.dumps(unwrap_api_response(request("POST", f"/api/skillto-v2/creator-agent/douyin/accounts/{args.account_uuid}/sync/batches", batch)), ensure_ascii=False))


def account_create(args):
    print(
        json.dumps(
            unwrap_api_response(request(
                "POST",
                "/api/skillto-v2/creator-agent/douyin/accounts",
                {
                    "account_uuid": args.account_uuid or uid(),
                    "account_name": args.account_name,
                    "douyin_account_id": args.douyin_account_id,
                },
            )),
            ensure_ascii=False,
        )
    )


def report(args):
    print(json.dumps(unwrap_api_response(request("GET", f"/api/skillto-v2/creator-agent/douyin/accounts/{args.account_uuid}/summary")), ensure_ascii=False, indent=2))


def import_source(args):
    source_root = Path(args.source_root)
    douyin_account_id = args.douyin_account_id
    account_name = args.account_name or os.environ.get("SKILLTO_CREATOR_ACCOUNT_NAME", "root").strip() or "root"
    account_uuid = ensure_account(account_name, douyin_account_id, args.account_uuid)
    if (source_root / "short_video_data.sqlite3").is_file():
        batch, video_rows = build_sqlite_batch(source_root, account_uuid, douyin_account_id, account_name)
    else:
        batch, video_rows = build_batch(source_root, account_uuid, douyin_account_id, account_name)
    sync_result = unwrap_api_response(request(
        "POST",
        f"/api/skillto-v2/creator-agent/douyin/accounts/{account_uuid}/sync/batches",
        batch,
    ))
    for row in video_rows:
        video_path = source_root / "videos" / f"{row['source_video_id']}.mp4"
        if video_path.is_file():
            upload_media(account_uuid, row["video_uuid"], "video", video_path)
        if row.get("cover_url"):
            try:
                upload_media(account_uuid, row["video_uuid"], "cover_image", video_path, download_url_value=row["cover_url"])
            except Exception as exc:
                print(f"cover upload skipped for {row['source_video_id']}: {exc}", file=sys.stderr)
    summary = unwrap_api_response(request("GET", f"/api/skillto-v2/creator-agent/douyin/accounts/{account_uuid}/summary"))
    result = {
        "account_uuid": account_uuid,
        "douyin_account_id": douyin_account_id,
        "sync": sync_result,
        "summary": summary,
    }
    print(json.dumps(result, ensure_ascii=False, indent=2))


def mcp_loop(_args):
    """Minimal stdio MCP-compatible JSON-RPC facade over the Creator API."""

    for line in sys.stdin:
        try:
            req = json.loads(line)
            method = req.get("method")
            params = req.get("params") or {}
            req_id = req.get("id")
            if method == "tools/list":
                result = {
                    "tools": [
                        {
                            "name": "creator_create_account",
                            "description": "Create a Douyin account",
                            "inputSchema": {
                                "type": "object",
                                "required": ["account_name", "douyin_account_id"],
                            },
                        },
                        {
                            "name": "creator_sync_batch",
                            "description": "Submit a normalized batch",
                            "inputSchema": {
                                "type": "object",
                                "required": ["account_uuid", "batch"],
                            },
                        },
                        {
                            "name": "creator_report",
                            "description": "Read account summary",
                            "inputSchema": {"type": "object", "required": ["account_uuid"]},
                        },
                    ]
                }
            elif method == "tools/call":
                name = params.get("name")
                arguments = params.get("arguments") or {}
                if name == "creator_create_account":
                    result = {
                        "content": [
                            {
                                "type": "text",
                                "text": json.dumps(
                                    request(
                                        "POST",
                                        "/api/skillto-v2/creator-agent/douyin/accounts",
                                        {
                                            "account_uuid": arguments.get("account_uuid") or uid(),
                                            "account_name": arguments["account_name"],
                                            "douyin_account_id": arguments["douyin_account_id"],
                                        },
                                    ),
                                    ensure_ascii=False,
                                ),
                            }
                        ]
                    }
                elif name == "creator_sync_batch":
                    result = {
                        "content": [
                            {
                                "type": "text",
                                "text": json.dumps(
                                    request(
                                        "POST",
                                        f"/api/skillto-v2/creator-agent/douyin/accounts/{arguments['account_uuid']}/sync/batches",
                                        arguments["batch"],
                                    ),
                                    ensure_ascii=False,
                                ),
                            }
                        ]
                    }
                elif name == "creator_report":
                    result = {
                        "content": [
                            {
                                "type": "text",
                                "text": json.dumps(
                                    request(
                                        "GET",
                                        f"/api/skillto-v2/creator-agent/douyin/accounts/{arguments['account_uuid']}/summary",
                                    ),
                                    ensure_ascii=False,
                                ),
                            }
                        ]
                    }
                else:
                    raise ValueError("unknown tool")
            else:
                result = {"ok": True}
            print(json.dumps({"jsonrpc": "2.0", "id": req_id, "result": result}, ensure_ascii=False), flush=True)
        except Exception as exc:
            print(
                json.dumps(
                    {
                        "jsonrpc": "2.0",
                        "id": req.get("id") if isinstance(req, dict) else None,
                        "error": {"code": -32000, "message": str(exc)},
                    },
                    ensure_ascii=False,
                ),
                flush=True,
            )


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)

    normalize_parser = sub.add_parser("normalize")
    normalize_parser.add_argument("--capture-dir", required=True)
    normalize_parser.add_argument("--output", required=True)
    normalize_parser.add_argument("--douyin-account-id", required=True)
    normalize_parser.add_argument("--name")
    normalize_parser.add_argument("--account-uuid")
    normalize_parser.add_argument("--batch-uuid")
    normalize_parser.add_argument("--device-uuid")
    normalize_parser.add_argument("--base-cursor", default="")
    normalize_parser.set_defaults(fn=normalize)

    media_parser = sub.add_parser("media-manifest")
    media_parser.add_argument("--media-dir", required=True)
    media_parser.add_argument("--output", required=True)
    media_parser.set_defaults(fn=media_manifest)

    sync_parser = sub.add_parser("sync")
    sync_parser.add_argument("--account-uuid", required=True)
    sync_parser.add_argument("--batch", required=True)
    sync_parser.set_defaults(fn=sync)

    create_parser = sub.add_parser("account-create")
    create_parser.add_argument("--account-uuid")
    create_parser.add_argument("--account-name", required=True)
    create_parser.add_argument("--douyin-account-id", required=True)
    create_parser.set_defaults(fn=account_create)

    report_parser = sub.add_parser("report")
    report_parser.add_argument("--account-uuid", required=True)
    report_parser.set_defaults(fn=report)

    import_parser = sub.add_parser("import-source")
    import_parser.add_argument("--source-root", required=True)
    import_parser.add_argument("--account-name", default="root")
    import_parser.add_argument("--douyin-account-id", required=True)
    import_parser.add_argument("--account-uuid")
    import_parser.set_defaults(fn=import_source)

    mcp_parser = sub.add_parser("mcp")
    mcp_parser.set_defaults(fn=mcp_loop)

    args = parser.parse_args()
    try:
        args.fn(args)
    except Exception as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    load_project_env()
    raise SystemExit(main())
