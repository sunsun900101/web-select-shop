const start = '<!-- navbar:start (generated from components/navbar.html) -->';
const end = '<!-- navbar:end -->';
const navbarSlot = /<!-- navbar:start \(generated from components\/navbar\.html\) -->[\s\S]*?<!-- navbar:end -->|<div\s+data-include="components\/navbar\.html"\s*>\s*<\/div>/g;

export function renderNavbar(html, template, page) {
    const navbar = template.trim().replace(/<a\b[^>]*>/g, tag => {
        const link = tag.replace(/\s+aria-current=(['"])[\s\S]*?\1/g, '');
        const href = link.match(/\bhref=(['"])([\s\S]*?)\1/)?.[2];
        return href === page ? link.replace(/>$/, ' aria-current="page">') : link;
    });
    let count = 0;
    const rendered = html.replace(navbarSlot, () => {
        count++;
        return `${start}\n${navbar}\n${end}`;
    });
    if (count !== 1) throw new Error(`${page} must contain exactly one navbar slot`);
    return rendered;
}
