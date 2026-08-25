import express from "express";
import qr from "qr-image";
import fs from "fs";
import bodyParser from "body-parser";
import multer from "multer"; 
import sharp from "sharp";   
import { fileURLToPath } from "url";
import { error } from "console";
import { dirname, join } from "path";

const app = express();
const PORT = process.env.PORT || 3000;

const __dirname = dirname(fileURLToPath(import.meta.url));

// Setup memory storage for fast, zero-disk-cleanup processing
const upload = multer({ storage: multer.memoryStorage() });

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

app.get("/", (req, res) => {
    res.sendFile(join(__dirname, "public", "index.html"));
});

app.post("/generate", upload.single("logo"), async (req, res) => {
    try {
        const url = req.body.URL;
        const imgName = req.body.img_name || "qrcode";
        const logoFile = req.file;

        // 1. Generate base QR code. Error Correction Level "H" reserves 30% space for structural changes.
        const qr_png = Buffer.from(qr.imageSync(url, { type: "png", ec_level: "H" }), "binary");

        let finalQrBuffer = qr_png;

        // 2. If an image/logo was uploaded, process and center it with a circular wrapper
        if (logoFile) {
            const qrMetadata = await sharp(qr_png).metadata();
            const qrWidth = qrMetadata.width;

            // Define dynamic sizes based on the QR dimensions
            const logoSize = Math.floor(qrWidth * 0.22);       // Size of the logo itself
            const borderPadding = Math.floor(qrWidth * 0.05); // Thickness of the white edge
            const bgSize = logoSize + borderPadding;          // Size of the white backing circle
            const radius = bgSize / 2;

            // Create a round clipping mask for the user's logo image
            const circleMask = Buffer.from(
                `<svg><circle cx="${logoSize / 2}" cy="${logoSize / 2}" r="${logoSize / 2}" /></svg>`
            );

            // Resize and clip the uploaded logo into a circle
            const circularLogo = await sharp(logoFile.buffer)
                .resize(logoSize, logoSize, { fit: "cover" })
                .composite([{ input: circleMask, blend: "dest-in" }])
                .toBuffer();

            // Create a solid white background circle wrapper using an SVG layout
            const whiteCircleBg = Buffer.from(
                `<svg width="${bgSize}" height="${bgSize}">
                    <circle cx="${radius}" cy="${radius}" r="${radius}" fill="white" />
                 </svg>`
            );

            // Composite the circular logo on top of the white background badge
            const logoBadge = await sharp(whiteCircleBg)
                .composite([{ input: circularLogo, gravity: "centre" }])
                .toBuffer();

            // Overlay the completed round badge directly into the center of the QR code
            finalQrBuffer = await sharp(qr_png)
                .composite([{
                    input: logoBadge,
                    gravity: "centre"
                }])
                .toBuffer();
        }

        // 3. Convert finalized buffer to Base64
        const qrBase64 = finalQrBuffer.toString("base64");      

        // 4. Render a fully styled download interface page
        res.send(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Your QR Code</title>
                <style>
                    body {
                        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                        background: #f4f7f6;
                        margin: 0;
                        padding: 0;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        min-height: 100vh;
                        color: #333;
                    }
                    .card {
                        background: white;
                        padding: 2.5rem;
                        border-radius: 12px;
                        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
                        text-align: center;
                        max-width: 400px;
                        width: 100%;
                    }
                    h1 {
                        font-size: 1.8rem;
                        margin-bottom: 1.5rem;
                        color: #2c3e50;
                    }
                    .qr-container {
                        background: #fff;
                        padding: 10px;
                        border: 1px solid #e2e8f0;
                        border-radius: 8px;
                        display: inline-block;
                        margin-bottom: 2rem;
                    }
                    img {
                        max-width: 100%;
                        height: auto;
                        display: block;
                    }
                    .btn {
                        display: inline-block;
                        background: #3498db;
                        color: white;
                        text-decoration: none;
                        padding: 0.8rem 2rem;
                        font-size: 1rem;
                        font-weight: 600;
                        border-radius: 6px;
                        transition: background 0.2s;
                        border: none;
                        cursor: pointer;
                        box-shadow: 0 2px 10px rgba(52, 152, 219, 0.3);
                    }
                    .btn:hover {
                        background: #2980b9;
                    }
                    .back-link {
                        display: block;
                        margin-top: 1.2rem;
                        color: #7f8c8d;
                        text-decoration: none;
                        font-size: 0.9rem;
                    }
                    .back-link:hover {
                        color: #34495e;
                    }
                </style>
            </head>
            <body>
                <div class="card">
                    <h1>Your QR Code is Ready</h1>
                    <div class="qr-container">
                        <img src="data:image/png;base64,${qrBase64}" alt="QR Code"/>
                    </div>
                    <br>
                    <a href="data:image/png;base64,${qrBase64}" download="${imgName}.png" class="btn">
                        Download QR Code
                    </a>
                    <a href="/" class="back-link">← Generate Another Code</a>
                </div>
            </body>
            </html>
        `);

    } catch (err) {
        console.error("Error generating QR code:", err);
        res.status(500).send("An error occurred while generating your QR code.");
    }
});

app.listen(PORT, () => {
    console.log(`server running on port ${PORT}`);
});
