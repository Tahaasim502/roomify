//checking if the subdomain exists within puter database and if not then we will create one
import puter from "@heyputer/puter.js";
import { HOSTING_CONFIG_KEY, createHostingSlug, fetchBlobFromUrl, getHostedUrl, getImageExtension, imageUrlToPngBlob, isHostedUrl} from "./utils";
type HostingConfig = {subdomain: string};
type HostedAsset = {url: string};


export const getOrCreateHostingConfig = async() : Promise<HostingConfig | null> => {
    //checking the database as returning the value
    const existing = (await puter.kv.get(HOSTING_CONFIG_KEY)) as HostingConfig | null;


    //if the subdomain exists or not
    if(existing?.subdomain)
    {
        return {subdomain: existing.subdomain};
    }
    
    const subdomain = createHostingSlug(); //function for creating a new subdomain

    try
    {
        //creating the hosting
        const created = await puter.hosting.create(subdomain,'.');

        const record = {subdomain: created.subdomain}; //this right here is where we create incase if its not present

        //saving it so we reuse the same subdomain next time
        await puter.kv.set(HOSTING_CONFIG_KEY, record);

        return record;
    }
    catch (e)
    {
        console.warn(`Could not find the sub domain ${e}`);
        return null;
    }
}

//blobs or base64 strings uploads to puter subdomain

export const uploadImageToHosting = async({hosting, url, projectId, label}: StoreHostedImageParams):Promise<HostedAsset | null> =>{
    if(!hosting || !url)
    {
        return null;
    }

    if(isHostedUrl(url))
    {
        return {url};
    }


    //transformation of image from png to url for hosting on puter and access the image through it
    try 
    {
        //transforming the image, blob(binary data)
        const resolved = label === "rendered" || label === "isometric" 
        ? await imageUrlToPngBlob(url) .then((blob) => blob ? {blob, contentType: 'image/png'} : null) : (await fetchBlobFromUrl(url));
        
        if(!resolved)
        {
            return null;
        }

        //tells what type of image it is image/png or image/jpeg
        const contentType = resolved.contentType || resolved.blob.type || '';

        //assigning the correct extention to the image 
        const ext = getImageExtension(contentType, url);

        //creating a file path to store data in puter
        const dir = `projects/${projectId}`;
        const filePath = `${dir}/${label}.${ext}`;

        const uploadFile = new File([resolved.blob], `${label}.${ext}`, {
            type: contentType,
        });
        

        //actual storage of data taking please is here eg: projects/12345/original.png rendered.png
        await puter.fs.mkdir(dir, {createMissingParents: true});
        await puter.fs.write(filePath, uploadFile);


        //generates the url along with the file path
        const hostedUrl = getHostedUrl({subdomain: hosting.subdomain}, filePath);

        return hostedUrl ?{url: hostedUrl} : null;
    }
    catch (e)
    {
        console.error(`Failed to host the image ${e}`);
        return null;
    }

}