// All outpoints are exclusive. Matching video endpoints allow a seamless cut;
// blending cannot repair different product poses or different lighting.
export const playbackConfig = Object.freeze({
  intro: Object.freeze({
    src: '/media/assets/triad-exhibition/assets/bright-intro-4k60-web.mp4?media=20261004',
    in: 0,
    out: 4,
  }),
  loop: Object.freeze({
    src: '/media/assets/triad-exhibition/assets/bright-idle-smooth-turns-4k60-web.mp4?media=20261004',
    in: 0,
    out: 2.5,
  }),
  frameRate: 60,
  // 0 for matching endpoints; optional incoming-only fade, capped at 150 ms.
  blendMs: 0,
});
