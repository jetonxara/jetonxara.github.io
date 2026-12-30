// Visitors are never asked for a key. The miniature city needs none.
// The real city is streamed from Google through Cesium ion and needs one key, yours. While ionToken is empty, the button for it stays hidden.
// To switch it on for everybody:
//  1. Make a free account at https://ion.cesium.com and add "Google Photorealistic 3D Tiles" from the Asset Depot
//  2. Under Access Tokens make a new token with only the scope assets:read, and under Allowed URLs write https://jetonxara.github.io
//  3. Paste it between the quotes below. Everybody can read this file, so never paste a token without Allowed URLs
// The free plan has a monthly limit. When it is used up, visitors are told so and keep the miniature.
// compare: false because Google's terms do not allow its map next to a map from another source
window.METROPOLIS = { ionToken: '', compare: false }
