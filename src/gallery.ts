import { gallery } from './projectGallery';

const projects = document.querySelector<HTMLElement>('#section-projects, main#content');
if (projects) gallery(projects);
