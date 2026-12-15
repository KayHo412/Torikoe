# Torikoe

## Project
A focused staff dashboard for the Tampere Joulutori Innovation Challenge 2026. It uses Keskustori's Reality Twin as a spatial map and pedestrian-count or area-use data to help staff notice when activity is rising and decide where to check or guide people.

## Prototype loop

**Pedestrian data → area alert on the twin → staff action**

1. Show Keskustori and its relevant areas on the available digital twin or a map derived from it.
2. Display pedestrian counts or area-use readings with their timestamps and locations, if the data supports that detail.
3. Highlight a rising-activity area using a transparent, simple rule or threshold.
4. Recommend a human response, such as asking a steward to check or manage a walkway.
5. Let staff acknowledge or resolve the alert.

## Known data context
Organizer Jana said the Reality Twin combines photorealistic Gaussian Splatting, 3D city mesh models, 3D point clouds, and georeferenced spatial data. Selected IoT and urban data themes include weather/environmental conditions, traffic and mobility, and pedestrian counts and area usage.

Still unknown: access method, exact schema, location granularity, update frequency, and whether an interactive 3D twin is exposed to participants. Inspect these before deciding the implementation approach.

## Fallback and honest claims
- If a suitable live feed is available, connect it.
- If only recorded readings are available, replay them.
- If readings are not suitable for area-level activity alerts, use clearly labeled simulated values to demonstrate the workflow and say that detection is unvalidated.
- Do not claim that unrelated sensor readings detect crowds, queues, or blockages.
- Machine learning is not required for the MVP; a clear threshold rule is sufficient.

## Scope and safety
This is a staff decision-support prototype, not a robot, general visitor app, emergency evacuation system, or autonomous sign controller. The market vendor map is not an approved emergency plan; do not infer or invent emergency exits or evacuation routes. Staff make the final decision.

## First implementation step
Inspect this repository and its instructions, then inspect the actual twin and data access provided for the hackathon. Confirm that pedestrian readings have locations and timestamps with enough detail and freshness to support the proposed alert. Adjust the prototype to what the data actually supports.
