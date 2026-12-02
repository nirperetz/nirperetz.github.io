// Image overrides for the procedural art.
//
// Drop a PNG into /redundancy/assets/ and map a sprite key to it here; the
// renderer will use the image instead of the code-drawn placeholder.
// Sprites are drawn bottom-centre anchored at the entity's feet, at 1 image
// pixel = 1 logical pixel (the canvas is 320x180).
//
// Keys:
//   bg.<theme>          full 320x180 background   (cafe, office, studio, tent, gallery,
//                                                  cellar, radio, startup, cubicles, cardshop)
//   station.<station>   job prop                   (espresso, writingDesk, cubicle, greenScreen,
//                                                  paperDesk, crystalBall, whiteboard, wineRack,
//                                                  djBooth, easel, startupDesk)
//   worker.<jobId>      worker standing, facing right (flipped automatically)
//   worker.<jobId>.poor worker after losing the job
//   hat.<hat>           hat, anchored bottom-centre on top of the head
//   player, rival       characters facing right
//   crate, door, doorOpen, grave, platform, ground
//
// Example:
//   'station.espresso': 'assets/espresso.png',
export const IMAGE_OVERRIDES = {};
