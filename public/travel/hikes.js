/**
 * Mountain hikes shown on the travel map. Each one gets a mountain marker;
 * clicking it opens the hike window (topo map, route, stats, profile, plan).
 *───────────────────────────────────────────────────────────────────┘
 *
 * Fields
 *   id          short unique id (letters, no spaces)
 *   name        shown as the title
 *   zone        region, shown under the title
 *   date        optional, e.g. "Oct 2025"
 *   summary     one or two lines under the title
 *   season      "summer" or "winter": map colours and sunrise / sunset times
 *   tz          optional time zone for GPX timestamps, e.g. "Asia/Tokyo"
 *               (with a timed GPX, waypoint times and moving time come from the track)
 *   start       optional start time, e.g. "07:30" (default: first plan time, else 08:00)
 *   time        optional, your real moving time, e.g. "5 h 40". If left out
 *               it is estimated from distance and climb (DIN 33466 rule).
 *   route       the path as [lat, lng] points, in walking order. A few points
 *               along the trail are enough; the line is smoothed between them.
 *   gpx         optional instead of `route`: a GPX file you exported from
 *               Strava / Garmin / YAMAP / AllTrails, e.g. "hikes/takao.gpx".
 *               Put the file in public/travel/hikes/. Its track is used as is.
 *   waypoints   points of interest: { name, kind, lat, lng, note?, time?, ele? }.
 *               `ele` (metres) overrides the height read from the terrain,
 *               e.g. an official summit height.
 *               A waypoint with kind "Summit" snaps to the highest ground
 *               within ~150 m, so its height is always right.
 *               Clicking a waypoint moves the sun to when you got there:
 *               its `time` (e.g. "10:45") if given, else start + walking time.
 *   plan        optional list of { time, text } for the "Plan" tab.
 *               Clicking a plan line moves the sun to that time too.
 *
 * Elevations, distance and ascent come from the route itself and real
 * terrain data (AWS Terrain Tiles), so you never type them in.
 * (Right-click a spot in Google Maps -> the first menu item copies "lat, lng".)
 */
const HIKES = [
  {
    id: "fuji",
    name: "Mt. Fuji",
    zone: "Yoshida Trail, Yamanashi",
    date: "15 Aug 2025",
    placeholder: false,
    season: "summer",
    tz: "Asia/Tokyo",
    summary: "The imperative climb of Japan via Yoshida trail. I aim to do a full climb from first base next summer.",
    gpx: "hikes/fuji.gpx", // recorded with YAMAP (the way up only)
    waypoints: [
      { name: "Trail start", kind: "Start", lat: 35.3852, lng: 138.74764 },
      { name: "Rest stop", kind: "Break · 19 min", lat: 35.37899, lng: 138.74451 },
      { name: "Long break", kind: "Break · 1 h 40", lat: 35.36907, lng: 138.73892 },
      { name: "Crater rim", kind: "Summit", lat: 35.36549, lng: 138.73306 },
    ],
    plan: [
      { time: "10:35", text: "Start up the Yoshida Trail" },
      { time: "11:24", text: "Short rest, around 2,700 m" },
      { time: "14:16", text: "Rest, around 3,240 m" },
      { time: "15:00", text: "Long break, around 3,370 m" },
      { time: "16:41", text: "Top of the trail at the crater rim" },
    ],
  },
  {
    id: "kitadake",
    name: "Mt. Kitadake",
    zone: "Southern Alps, Yamanashi",
    date: "14–15 Aug 2026",
    placeholder: false,
    season: "summer",
    tz: "Asia/Tokyo", // GPS times are shown in this time zone
    summary: "First hike of 2026, up the ridge to Kata-no-koya hut, then summit Mt. Kitadake. The descent was harder than we expected.",
    gpx: "hikes/kitadake.gpx", // recorded with YAMAP
    waypoints: [
      { name: "Hirogawara", kind: "Trailhead", lat: 35.69713, lng: 138.27085 },
      { name: "Shirane Oike hut", kind: "Hut", lat: 35.68646, lng: 138.25235 },
      { name: "Kata-no-koya", kind: "Hut · night", lat: 35.6796, lng: 138.23776 },
      { name: "Mt. Kitadake", kind: "Summit", lat: 35.6746, lng: 138.23893, ele: 3193 },
    ],
    plan: [
      { time: "09:33", text: "Day 1 · Set off from Hirogawara" },
      { time: "12:04", text: "Day 1 · Break at Shirane Oike hut" },
      { time: "16:00", text: "Day 1 · Kata-no-koya hut, night on the ridge" },
      { time: "04:51", text: "Day 2 · Leave the hut" },
      { time: "05:59", text: "Day 2 · Summit of Mt. Kitadake" },
      { time: "09:49", text: "Day 2 · Break at Shirane Oike hut" },
      { time: "12:31", text: "Day 2 · Back at Hirogawara" },
    ],
  }
];
