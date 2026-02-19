import express from "express";
import qr from "qr-image";
import fs from "fs";
import bodyParser from "body-parser";
import { fileURLToPath } from "url";
import { error } from "console";
import { dirname, join } from "path";

const app = express();
const PORT = process.env.PORT || 3000;

const __dirname = dirname(fileURLToPath(import.meta.url));

app.use(bodyParser.urlencoded({extended: true}));
app.use(express.static("public"));

app.get("/", (req,res) => {
    res.send(__dirname, "public", "index.html");
});


app.post("/generate", (req, res) => {
    const url = req.body.URL;
    const imgName = req.body.img_name;

    const qr_png = qr.imageSync(url, { type: "png" }); 
    const qrBase64 = qr_png.toString("base64");      

    res.send(`
        <h1>Your QR Code</h1>
        <img src="data:image/png;base64,${qrBase64}" alt="QR Code"/>
        <br><br>
        <a href="data:image/png;base64,${qrBase64}" download="${imgName}.png">
            <button>Download QR Code</button>
        </a>
    `);
});

app.listen(PORT, () =>{
    console.log(`server running on port ${PORT}`)
});

