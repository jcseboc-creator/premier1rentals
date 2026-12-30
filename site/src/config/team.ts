export interface TeamMember {
  name: string;
  title: string;
  bio: string;
  /** Headshot under /public/team/. null shows the person's initial until the photo is in. */
  photo: string | null;
}

/** Names, titles and descriptions as Netty sent them (WhatsApp, 29 Dec 2026). */
export const team: TeamMember[] = [
  {
    name: 'Netty',
    title: 'Co-CEO / COO — Operations & Business Development',
    bio: 'Provides executive leadership with a focus on business operations, organizational development, and strategic growth. Oversees operational performance and helps drive the company’s day-to-day success.',
    photo: '/team/netty.webp',
  },
  {
    name: 'Byron',
    title: 'Co-CEO / CFO — Finance & Financial Strategy',
    bio: 'Provides executive leadership with a focus on financial management, fiscal planning, and long-term financial strategy. Oversees financial performance and supports the company’s continued growth.',
    photo: '/team/byron.webp',
  },
  {
    name: 'Cici',
    title: 'Operations & Social Media Manager',
    bio: 'Oversees daily operations while managing the company’s social media presence and digital content. Brings together operational coordination, creative content development, and brand engagement.',
    photo: '/team/cici.webp',
  },
  {
    name: 'Pam',
    title: 'Marketing Manager',
    bio: 'Leads marketing initiatives and brand development, focusing on strategic campaigns, promotional opportunities, and maintaining a consistent brand presence across marketing channels.',
    photo: '/team/pam.webp',
  },
];
