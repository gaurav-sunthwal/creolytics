import chai from "@/assets/photos/chai.jpg";
import laddu from "@/assets/photos/laddu.jpg";
import palette from "@/assets/photos/palette.jpg";

/**
 * Openly licensed photos from Wikimedia Commons, credited at /photo-credits. CC BY-SA and the Free Art License require that credit.
 * None shows a recognisable face: the licence covers the photo, not the consent of the person in it.
 */
export const photos = {
  palette: { src: palette, alt: "An open eyeshadow palette beside makeup brushes", by: "freestocks.org", licence: "CC0", licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/", source: "https://commons.wikimedia.org/wiki/File:Makeup_brushes_and_eyeshadows_(Unsplash).jpg" },
  chai: { src: chai, alt: "Someone typing on a phone next to a glass of chai", by: "Rohit Tandon", licence: "CC0", licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/", source: "https://commons.wikimedia.org/wiki/File:Businessman_with_coffee_outdoors_(Unsplash).jpg" },
  laddu: { src: laddu, alt: "Rows of freshly rolled laddus", by: "Satdeep Gill", licence: "CC BY-SA 4.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/", source: "https://commons.wikimedia.org/wiki/File:Laddu_preparation_for_Punjabi_wedding_06.jpg" },
};
export type PhotoName = keyof typeof photos;
