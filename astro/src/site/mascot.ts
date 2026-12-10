// The assistant mascot, drawn as vector so it stays sharp at any size and on any screen.
// Every pose and emotion is already in the markup; CSS in c.css shows the parts that fit
// the orb's data-state (idle, typing, listening, thinking, happy, point, care, sorry).
// Gradients live once per page in MASCOT_DEFS (rendered by Layout), so each mascot stays light.

// A hand is a short rounded arm that grows out of the body (its base hides behind the sphere);
// the hand resting at the chin sits in front, so it is a plain droplet.
const hand = (cls: string, at: string, grad: 'b' | 'o', front = false) =>
  `<g class="m-hand ${cls}" transform="${at}"><g class="m-hand__in">` +
  (front
    ? `<ellipse rx="11.5" ry="19" fill="url(#ilm-hand-${grad})"/>`
    : `<path d="M-12 26C-12 14-11.5 3-11.5-3A11.5 11.5 0 0 1 11.5-3C11.5 3 12 14 12 26Z" fill="url(#ilm-hand-${grad})"/>`) +
  `<ellipse cx="-4.2" cy="-5" rx="3.2" ry="5.5" fill="#fff" opacity=".5"/>` +
  `</g></g>`;

const eye = (cx: number) =>
  `<g class="m-eye" style="transform-origin:${cx}px 96px">` +
  `<ellipse cx="${cx}" cy="96" rx="7.6" ry="11" fill="#11185a"/>` +
  `<circle cx="${cx + 2.6}" cy="91.2" r="2.8" fill="#fff"/>` +
  `<circle cx="${cx - 2.2}" cy="100.5" r="1.2" fill="#fff" opacity=".6"/>` +
  `</g>`;

export const MASCOT_SVG =
  `<svg class="m" viewBox="0 0 200 200" aria-hidden="true" focusable="false">` +
  `<g class="m-bob">` +
  // hands behind the body
  hand('m-hl-wave', 'translate(24 82) rotate(-38)', 'b') +
  hand('m-hl-down', 'translate(31 128) rotate(198)', 'b') +
  hand('m-hr-down', 'translate(169 128) rotate(162)', 'o') +
  hand('m-hr-up', 'translate(176 82) rotate(38)', 'o') +
  hand('m-hr-point', 'translate(178 104) rotate(80)', 'o') +
  // body
  `<circle cx="100" cy="100" r="66" fill="url(#ilm-body)"/>` +
  `<circle cx="100" cy="100" r="66" fill="url(#ilm-warm)"/>` +
  `<circle cx="100" cy="100" r="66" fill="url(#ilm-shade)"/>` +
  `<ellipse cx="74" cy="62" rx="32" ry="17" fill="url(#ilm-gloss)" transform="rotate(-30 74 62)"/>` +
  `<ellipse cx="141" cy="64" rx="9" ry="4.5" fill="#fff" opacity=".45" transform="rotate(40 141 64)"/>` +
  `<path class="m-heart" d="M132 136c0-4-6-4.5-6 0 0 3.5 6 6.5 6 8 0-1.5 6-4.5 6-8 0-4.5-6-4-6 0z" fill="#fff" opacity=".45"/>` +
  // face
  `<g class="m-face">` +
  `<ellipse class="m-blush" cx="71" cy="113" rx="8.5" ry="4.6" fill="#ff6f8e"/>` +
  `<ellipse class="m-blush" cx="129" cy="113" rx="8.5" ry="4.6" fill="#ff6f8e"/>` +
  `<g class="m-look"><g class="m-eyes">` + eye(82) + eye(118) + `</g></g>` +
  `<path class="m-line m-eyes-happy" d="M74 99Q82 87 90 99M110 99Q118 87 126 99"/>` +
  `<path class="m-line m-brows-worry" d="M71 83Q78 77 88 76M129 83Q122 77 112 76"/>` +
  `<path class="m-line m-brow-think" d="M110 77Q119 70 128 75"/>` +
  `<path class="m-line m-mouth m-mouth--smile" d="M89 117Q100 126 111 117"/>` +
  `<g class="m-mouth m-mouth--grin"><path d="M86 114Q100 133 114 114Z" fill="#11185a"/><path d="M92.5 122.5Q100 130.5 107.5 122.5Q100 119.5 92.5 122.5Z" fill="#ff8f8a"/></g>` +
  `<ellipse class="m-mouth m-mouth--o" cx="100" cy="119" rx="5" ry="6.5" fill="#11185a"/>` +
  `<path class="m-line m-mouth m-mouth--small" d="M93 120Q101 123 108 118"/>` +
  `<path class="m-line m-mouth m-mouth--sad" d="M90 122Q100 114 110 122"/>` +
  `</g>` +
  `<path class="m-sweat" d="M146 60q6 9 0 12.5q-6-3.5 0-12.5z" fill="#d7e3ff"/>` +
  // hand in front of the body: chin while thinking
  hand('m-hl-chin', 'translate(70 136) rotate(50)', 'b', true) +
  `</g>` +
  `<g class="m-dots"><circle cx="150" cy="46" r="4" fill="#8fa0ff"/><circle cx="165" cy="34" r="5" fill="#ffb36b"/><circle cx="181" cy="22" r="6" fill="#2f49e8"/></g>` +
  `</svg>`;

export const ORB_HTML = `<span class="c-orb__glow"></span><span class="c-orb__core">${MASCOT_SVG}</span>`;

export const MASCOT_DEFS =
  `<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>` +
  `<linearGradient id="ilm-body" x1=".04" y1=".38" x2=".96" y2=".62">` +
  `<stop offset="0" stop-color="#2440ee"/><stop offset=".25" stop-color="#5a6ff6"/><stop offset=".42" stop-color="#9da3f0"/><stop offset=".52" stop-color="#c8b2e3"/>` +
  `<stop offset=".62" stop-color="#f4b293"/><stop offset=".78" stop-color="#ff8b3c"/><stop offset="1" stop-color="#f06a10"/></linearGradient>` +
  `<radialGradient id="ilm-warm" cx=".8" cy=".82" r=".42"><stop offset="0" stop-color="#ff7410" stop-opacity=".55"/><stop offset="1" stop-color="#ff7410" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="ilm-shade" cx=".4" cy=".32" r=".78" fx=".36" fy=".26">` +
  `<stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset=".86" stop-color="#0b1a8a" stop-opacity=".26"/><stop offset="1" stop-color="#050f60" stop-opacity=".5"/></radialGradient>` +
  `<radialGradient id="ilm-gloss"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".55" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="ilm-hand-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a82ff"/><stop offset="1" stop-color="#1f35d2"/></linearGradient>` +
  `<linearGradient id="ilm-hand-o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb680"/><stop offset="1" stop-color="#ee6c0c"/></linearGradient>` +
  `</defs></svg>`;
