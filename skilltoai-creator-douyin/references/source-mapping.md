# Source project mapping

The default source is `D:\Backup\Documents\ChatGPT\抖音创作者中心数据`.

- `api-capture/works_list_xhr.json`: account works and basic metadata.
- `api-capture/all_item_mget.json` or `work_detail_xhr.json`: detailed metrics.
- `api-capture/all_metric_trends.json`: date/hour trend points.
- `api-capture/all_diagnostic_curves.json`: retention, bounce, and like curves.
- `videos/`: downloaded MP4 files; `transcripts/` and `asr-output/`: SRT/ASR
  preprocessing inputs.

The normalizer emits only canonical entities (`account`, `video`,
`metric_snapshot`, `curve`, `curve_point`, `trend`, `trend_point`,
`transcript_line`, `media_binding`). Raw JSON remains local for traceability and
is never sent to the SaaS API.
