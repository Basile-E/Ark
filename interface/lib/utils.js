import {clsx} from 'clsx';
import {twMerge} from 'tailwind-merge';
export const cn=(...args)=>twMerge(clsx(args));
export const sanitizeText=value=>String(value??'');
