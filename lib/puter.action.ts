import puter from "@heyputer/puter.js";
import { getOrCreateHostingConfig, uploadImageToHosting } from "./puter.hosting";
import { isHostedUrl } from "./utils";

//every project is saved under a key like roomify_project_12345
const PROJECT_PREFIX = "roomify_project_";


export const signIn = async() => await puter.auth.signIn();

export const signOut = async() => await puter.auth.signOut();

export const getCurrentUser = async() => {
    try
    {
        return await puter.auth.getUser();
    }
    catch
    {
        return null;
    }
}


//user uploads an image, this function handles hosting the source and rendered images, resolves their URLs, and prepares a clean project object to be stored inside Puter
export const createProject = async({item, visibility = "private"}: CreateProjectParams):
    Promise<DesignItem | null | undefined> =>
    {
        const projectId = item.id;

        const hosting = await getOrCreateHostingConfig();

        const hostedSource = projectId ?
            await uploadImageToHosting({
                hosting, url: item.sourceImage, projectId, label: 'source',
            }) : null;

        const hostedRender = projectId && item.renderedImage ?
            await uploadImageToHosting({
                hosting, url:item.renderedImage, projectId, label: 'rendered',
            }) : null;
        
        const hostedIsometric = projectId && item.isometricImage ?
            await uploadImageToHosting({
                hosting, url: item.isometricImage, projectId, label: 'isometric',
            }) : null;

        const resolvedSource = hostedSource?.url || (isHostedUrl(item.sourceImage) ? item.sourceImage : '');

        if(!resolvedSource)
        {
            console.warn("Failed to host source image, skipping save.")
            return null;
        }

        const resolvedRender = hostedRender ?.url ? hostedRender ?.url : item.renderedImage && isHostedUrl(item.renderedImage) ? item.renderedImage : undefined;

        const {
            sourcePath: _sourcePath,
            renderedPath: _renderedPath,
            publicPath: _publicPath,
            ...rest
        } = item;

        const payload = {
            ...rest,
            sourceImage: resolvedSource,
            renderedImage: resolvedRender,
            isometricImage: hostedIsometric?.url || (item.isometricImage && isHostedUrl(item.isometricImage) ? item.isometricImage : undefined),
        }

        try
        {
            //save straight into the user's own Puter key-value storage (no worker needed)
            //puter.js only lets each signed-in user read/write their OWN data
            const saved: DesignItem = { ...payload, updatedAt: new Date().toISOString() } as DesignItem;
            await puter.kv.set(`${PROJECT_PREFIX}${projectId}`, saved);
            return saved;
        }
        catch(e)
        {
            console.error(`Failed to save the project ${e}`);
            return null;
        }
    }


//get ALL projects of the logged in user (for the home page)
export const getProjects = async(): Promise<DesignItem[]> =>
{
    try
    {
        //list every key starting with our prefix, "true" = also return the values
        const items = (await puter.kv.list(`${PROJECT_PREFIX}*`, true)) as unknown as { key: string; value: DesignItem }[];

        const projects = (items || []).map((item) => item.value).filter(Boolean);

        //newest project first
        return projects.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    }
    catch(e)
    {
        console.error(`Failed to load projects ${e}`);
        return [];
    }
}


//get ONE project by its id (for the visualizer page, e.g. after a page reload)
export const getProjectById = async({id}: {id: string}): Promise<DesignItem | null> =>
{
    try
    {
        const project = (await puter.kv.get(`${PROJECT_PREFIX}${id}`)) as DesignItem | null;
        return project ?? null;
    }
    catch(e)
    {
        console.error(`Failed to load the project ${e}`);
        return null;
    }
}
