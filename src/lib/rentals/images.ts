import sharp from "sharp";

// Decode and re-encode uploads to reject corrupt images and remove metadata.
export async function normalizeEquipmentImages(images: string[]): Promise<string[]> {
  return Promise.all(images.map(async image => {
    const input = Buffer.from(image.split(",")[1], "base64");
    for (const quality of [78, 60, 40, 25]) {
      const output = await sharp(input, { limitInputPixels: 16_000_000, failOn: "warning" })
        .rotate().resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality }).toBuffer();
      const encoded = `data:image/jpeg;base64,${output.toString("base64")}`;
      if (encoded.length <= 350000) return encoded;
    }
    throw new Error("Image could not be compressed.");
  }));
}
