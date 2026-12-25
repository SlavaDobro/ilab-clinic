// Links of the WordPress version (the pages wp-home.json and wp-doctors.json): the clinic's WordPress has no pages for two departments
// of the new site, so their links lead to the list of departments.
import { base, pageHref } from './data';

const NO_PAGE = ['klinika-zdorovya-i-dolgoletiya', 'zubotehnicheskaya-laboratoriya'];
export const wpPage = (slug: string) => `${base}/${slug}.html`;
export const wpDept = (id: string) => (id === 'laboratornye-issledovaniya' ? pageHref('labs') : NO_PAGE.includes(id) ? pageHref('services') : wpPage(id));
