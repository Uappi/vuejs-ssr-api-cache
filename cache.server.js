import path from 'path';
import fs from 'fs';

export default function ({ $axios, route }, inject) {
  const cacheDir = './static/cache';
  let clearCache = route.query['front-clear-cache-pass'] === 'HASH_LIMPEZA_CACHE';

  const allowedCacheUrls = [
    '/v2/front/struct/menus/menuPrincipal',
    '/v2/front/struct/menus/top-pitchbar',
    '/v2/front/url/home',
    '/v2/front/settings',
    '/v2/front/showcase/banners/main-banner',
    '/v2/front/struct/menus/home-pitchbar',
    'v2/front/struct/menus/footer-menu',
    //DEMAIS APIS QUE GOSTARIA DE REALIZAR O CACHE
  ];

  if (fs.existsSync(`${cacheDir}/.front-cache-date`)) {
    const cacheDateFileContent = fs.readFileSync(path.join(cacheDir, '.front-cache-date'), 'utf-8').replace(/"/g, '');
    const actualTime = new Date();
    const cacheCreationTime = new Date(cacheDateFileContent);
    const timeDifference = actualTime.getTime() - cacheCreationTime.getTime();

    if (Math.trunc(timeDifference / (1000 * 60)) >= 30) clearCache = true;
  }

  if (clearCache) {
    // Exclui arquivos de cache
    fs.readdir(cacheDir, (err, files) => {
      if (err) {
        console.error('[CACHE] Erro ao ler o diretório', err);
        return;
      }

      files.forEach(file => {
        if (path.extname(file) === '.json') {
          const filePath = path.join(cacheDir, file);

          // Exclui o arquivo
          fs.unlink(filePath, err => {
            if (err) {
              console.error('[CACHE] Erro ao excluir o arquivo', err);
              return;
            }
            console.log(`[CACHE] Arquivo ${file} excluído com sucesso`);
          });
        }
      });
    });
    // Exclui arquivo de validade do cache
    fs.unlink(path.join(cacheDir, '.front-cache-date'), err => {
      if (err) {
        console.error('[CACHE] Erro ao excluir o arquivo', err);
        return;
      }
      console.log('[CACHE] Arquivo .front-cache-date excluído com sucesso');
    });
  }

  $axios.onResponse(res => {
    if (!fs.existsSync(cacheDir)) {
      fs.mkdirSync(cacheDir, { recursive: true });
    }
    
    if (!clearCache && allowedCacheUrls.includes(res.config.url)) {
      const fileName = getFileName(res.config.url);
      const filePath = path.join(cacheDir, fileName);
  
      if (!fs.existsSync(filePath)) writeFile(fileName, res.data);
      if (!fs.existsSync(`${cacheDir}/.front-cache-date`)) writeFile('.front-cache-date', new Date());
    }
  });

  function writeFile (fileName, data) {
    // eslint-disable-next-line
    console.warn('[CACHE] Cache escrito no arquivo:', fileName);
    const filePath = path.join(cacheDir, fileName);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  }



  function getFileName (val) {
    let fileName = val.replace(/\//g, '-');
    fileName = fileName.replace(/^-+|-+$/g, '');
    fileName = fileName.replace(/(.*)?\?(.*)/g, '$1_$2');

    return `${fileName}.json`;
  }

  async function getRequestCache(uri) {
    const fileName = getFileName(uri);
    const filePath = path.join(cacheDir, fileName);

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const cachedData = JSON.parse(content);
      // console.warn('Pegou do cache ' + uri);
      return { data: cachedData }; // estrutura semelhante ao axios
    } catch (err) {
      // Se falhar o cache, faz a requisição à API
      try {
        const response = await $axios.get(uri);
        // console.warn('Pegou da API ' + uri);
        return { data: response.data }; // estrutura semelhante ao axios
      } catch (axiosError) {
        // console.error('Erro na request: ' + uri, axiosError);
        throw axiosError; // mantém o catch da chamada original funcionando
      }
    }
  }

  inject('getRequestCache', getRequestCache);
}