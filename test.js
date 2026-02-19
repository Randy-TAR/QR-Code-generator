import inquirer  from "inquirer";
import qr from "qr-image";
import fs from "fs";
import { error } from "console";

inquirer
    .prompt([
        {
        message: "Type in the URL/Link: ",
        name: "URL"
        },
        {
        message: "image name: ",
        name: "img_name"
        },
    ])
    .then((answer) => {
        // console.log(answer);
        const url = answer.URL;
        var qr_svg = qr.image(url);
        const img = answer.img_name;
        qr_svg.pipe(fs.createWriteStream(img + ".png"));
        fs.writeFile("URL.txt",url,(err) => {
            if(err) throw err;
            console.log("file has been created");
        })
    })
    .catch((error) => {
        if(error.isTtyError){

        }else{

        }
    });

