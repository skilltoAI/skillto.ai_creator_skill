# Two-pass cinematic prompt templates

## 1. MJ8.2 scene-anchor prompt (English)

Use this as text-to-image. The character description improves casting direction but does **not** guarantee a persistent face.

```text
Character features:
<age range, ethnicity, face shape, hair or bald head, skin tone/texture, signature accessories, wardrobe silhouette, physical mannerism.>

Full shot prompt:
<photorealistic cinematic still; story beat and action; precise place and time; camera height, lens, shot size, subject screen position and composition; foreground/midground/background design; practical and motivated light sources; key/fill/rim direction and colour; facial illumination pattern; intended emotion; depth of field and texture.>

Constraints: <no text, no watermark, no unwanted people or props, any continuity constraints.>
```

Keep the prompt compact enough for the selected MJ8.2 endpoint. Preserve the camera and light requirements if shortening it; remove decorative adjectives first.

## 2. ImageGen identity-replacement prompt

Use the approved MJ anchor as the edit target. Provide a reference image only to establish identity, not pose, shot, or lighting.

```text
Use case: identity-preserve
Asset type: approved cinematic video keyframe
Input images: Image 1 is the composition and light target. Image 2 is the identity reference only; it must not alter the composition, pose, camera, setting, or lighting.
Primary request: Replace only the pictured person in Image 1 with the same person represented by Image 2. Match their facial structure, skin tone, distinctive features, hair/bald head and specified wardrobe.
Constraints: Keep Image 1 unchanged apart from the person: identical crop, lens perspective, camera position, body pose, hand placement, prop handling, environment, set dressing, depth of field, facial expression, and atmospheric haze. Preserve the original face-light pattern exactly: key direction, highlight placement, shadow shape and density, colour spill, rim light and eye highlights. Retain the original realistic skin texture, pores, specular response, and tonal grading. Do not beautify, relight, reframe, add people, change props, add text, or add a watermark.
```

## Review checklist

- Does the MJ anchor clearly express the story beat before identity replacement?
- Is the subject's location in frame, eye line, and action usable for the later video?
- Did the edit preserve the same cast shadow, facial light, practical light sources, and background bokeh?
- Does the final face look like the approved identity reference without a plastic skin finish?
