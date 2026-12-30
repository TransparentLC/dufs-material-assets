import prism from 'prismjs';

/**
 * @param {String} lang
 * @returns {Promise<Boolean>}
 */
export default async lang => {
    if (prism.languages[lang]) return true;
    switch (lang) {
        case 'c':
            await import('prismjs/components/prism-c.js');
            return true;
        case 'cpp':
            await import('prismjs/components/prism-c.js');
            await import('prismjs/components/prism-cpp.js');
            return true;
        case 'dotnet':
        case 'cs':
        case 'csharp':
            await import('prismjs/components/prism-csharp.js');
            return true;
        case 'go':
            await import('prismjs/components/prism-go.js');
            return true;
        case 'go-module':
            await import('prismjs/components/prism-go-module.js');
            return true;
        case 'java':
            await import('prismjs/components/prism-java.js');
            return true;
        case 'jsx':
            // await import('prismjs/components/prism-javascript.js');
            await import('prismjs/components/prism-jsx.js');
            return true;
        case 'ts':
        case 'typescript':
            // await import('prismjs/components/prism-javascript.js');
            await import('prismjs/components/prism-typescript.js');
            return true;
        case 'tsx':
            // await import('prismjs/components/prism-javascript.js');
            await import('prismjs/components/prism-typescript.js');
            await import('prismjs/components/prism-tsx.js');
            return true;
        case 'php':
            await import('prismjs/components/prism-php.js');
            await import('prismjs/components/prism-php-extras.js');
            return true;
        case 'py':
        case 'python':
            await import('prismjs/components/prism-python.js');
            return true;
        // case 'html':
        // case 'mathml':
        // case 'svg':
        // case 'xml':
        // case 'ssml':
        // case 'atom':
        // case 'rss':
        // case 'markup':
        //     await import('prismjs/components/prism-markup.js');
        //     return true;
        // case 'css':
        //     await import('prismjs/components/prism-css.js');
        //     await import('prismjs/components/prism-css-extras.js');
        //     return true;
        case 'lua':
            await import('prismjs/components/prism-lua.js');
            return true;
        case 'rust':
            await import('prismjs/components/prism-rust.js');
            return true;
        case 'kt':
        case 'kts':
        case 'kotlin':
            await import('prismjs/components/prism-kotlin.js');
            return true;
        case 'docker':
        case 'dockerfile':
            await import('prismjs/components/prism-docker.js');
            return true;
        case 'powershell':
            await import('prismjs/components/prism-powershell.js');
            return true;
        case 'json':
        case 'webmanifest':
            await import('prismjs/components/prism-json.js');
            return true;
        case 'batch':
            await import('prismjs/components/prism-batch.js');
            return true;
        case 'sh-session':
        case 'shell-session':
            await import('prismjs/components/prism-shell-session.js');
            return true;
        case 'sh':
        case 'shell':
        case 'bash':
            await import('prismjs/components/prism-bash.js');
            return true;
        case 'markup-templating':
            await import('prismjs/components/prism-markup-templating.js');
            return true;
        // case 'js':
        // case 'javascript':
        //     await import('prismjs/components/prism-javascript.js');
        //     return true;
        case 'yml':
        case 'yaml':
            await import('prismjs/components/prism-yaml.js');
            return true;
    }
    return false;
};
