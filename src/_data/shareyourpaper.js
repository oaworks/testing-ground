// Builds the ShareYourPaper test pages: every page in pages.yml, for every
// environment in environments.yml (plus one from SYP_EMBED / SYP_API, if set).
// Each build is one HTML page at shareyourpaper/<environment>/<page>.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (file) => yaml.load(fs.readFileSync(path.join(here, "..", "shareyourpaper", file), "utf8"));

// The API treats a deposit as coming from OA.Works' own sites when the page URL
// contains one of these (worker/src/deposit.coffee in oaworks/api). Only pages
// marked first_party may have one in their URL.
const FIRST_PARTY = ["oa.works", "openaccessbutton.org", "shareyourpaper.org"];
// APIs whose deposits reach the real Zenodo unless the page passes demo: true.
const REAL_DEPOSIT_APIS = ["api.oa.works", "bg.api.oa.works"];

const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const PAGE_SLUG = /^[a-z0-9][a-z0-9.-]*$/;

function fail(message) {
  throw new Error(`shareyourpaper: ${message}`);
}

function checkUrl(value, what) {
  let url;
  try {
    url = new URL(value);
  } catch {
    fail(`${what} is not a full URL: ${value}`);
  }
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) fail(`${what} must use https: ${value}`);
  return url;
}

function noMarkup(value, where) {
  if (typeof value === "string" && /[<>]/.test(value)) fail(`${where} contains < or >: ${value}`);
  if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) noMarkup(v, `${where}.${k}`);
}

function environments() {
  const list = Object.entries(read("environments.yml") || {}).map(([name, env]) => ({ name, ...env }));
  if (process.env.SYP_EMBED || process.env.SYP_API) {
    list.push({
      name: process.env.SYP_ENVIRONMENT || "local",
      description: "Built from the SYP_EMBED and SYP_API variables.",
      embed: process.env.SYP_EMBED,
      api: process.env.SYP_API,
      demo: process.env.SYP_DEMO === "true",
    });
  }
  for (const env of list) {
    if (!SLUG.test(env.name)) fail(`environment name "${env.name}" must be lower case letters, numbers and hyphens`);
    if (!env.embed || !env.api) fail(`environment "${env.name}" needs both embed and api`);
    checkUrl(env.embed, `${env.name}.embed`);
    const api = checkUrl(env.api, `${env.name}.api`);
    if (env.api.endsWith("/")) fail(`${env.name}.api must not end with a slash: ${env.api}`);
    if (REAL_DEPOSIT_APIS.includes(api.hostname) && env.demo !== true) {
      fail(`environment "${env.name}" uses ${api.hostname} without demo: true, so its deposits would reach the real Zenodo`);
    }
    if (env.skip && !Array.isArray(env.skip)) fail(`${env.name}.skip must be a list of page names`);
  }
  return list;
}

function pages() {
  const list = (read("pages.yml") || []).map((page) => ({ layout: "plain", config: {}, ...page }));
  const seen = new Set();
  for (const page of list) {
    if (!page.name || !PAGE_SLUG.test(page.name)) fail(`page name "${page.name}" must be lower case letters, numbers, dots and hyphens`);
    if (seen.has(page.name)) fail(`page "${page.name}" is listed twice`);
    if (page.name === "index") fail(`"index" is reserved for each environment's list of pages; choose another page name`);
    seen.add(page.name);
    if ("owner" in (page.config || {})) fail(`page "${page.name}": set owner with the page's owner field, not in config`);
    if (!fs.existsSync(path.join(here, "..", "_includes", "layouts", `${page.layout}.njk`))) {
      fail(`page "${page.name}": no layout called "${page.layout}" in src/_includes/layouts`);
    }
    noMarkup(page.config, `${page.name}.config`);
  }
  return list;
}

function firstPartyIn(text) {
  return FIRST_PARTY.filter((domain) => text.includes(domain));
}

const deployed = process.env.CF_PAGES_URL || "";
if (firstPartyIn(deployed).length) fail(`the site's own address (${deployed}) contains ${firstPartyIn(deployed)}; host it elsewhere`);

const envList = environments();
const pageList = pages();
const builds = [];

for (const env of envList) {
  for (const page of pageList) {
    if ((env.skip || []).includes(page.name)) continue;
    const urlPath = `/shareyourpaper/${env.name}/${page.name}`;
    const found = firstPartyIn(urlPath);
    if (page.first_party && !found.length) fail(`page "${page.name}" is first_party, so its URL needs one of ${FIRST_PARTY.join(", ")}`);
    if (!page.first_party && found.length) fail(`${urlPath} contains ${found}; only first_party pages may`);

    const config = {};
    if (page.owner !== "none") {
      config.owner = page.owner || `syp-${env.name}-${page.name.replace(/\./g, "-")}@email.ghostinspector.com`;
    }
    Object.assign(config, page.config);
    const api = page.api || env.api;
    if (page.api) {
      const url = checkUrl(page.api, `${page.name}.api`);
      if (page.api.endsWith("/")) fail(`${page.name}.api must not end with a slash: ${page.api}`);
      if (REAL_DEPOSIT_APIS.includes(url.hostname) && env.demo !== true) {
        fail(`page "${page.name}" uses ${url.hostname} in environment "${env.name}" without demo: true, so its deposits would reach the real Zenodo`);
      }
    }
    const options = { api };
    if (env.demo) options.demo = true;
    options.config = config;

    builds.push({
      env,
      page,
      url: urlPath,
      permalink: `shareyourpaper/${env.name}/${page.name}.html`,
      options,
    });
  }
}

export default {
  environments: envList,
  pages: pageList,
  builds,
};
