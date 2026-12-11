import dotenv from "dotenv"
import ImageKit from "imagekit";

dotenv.config()

const imagekit = new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT
});

export async function uploadVideo({ file, fileName }) {

    const result = await imagekit.upload({
        file,
        fileName
    })

    return result
}