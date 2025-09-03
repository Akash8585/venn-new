import { google } from 'googleapis';

export function getPeopleClient(accessToken: string) {
  return google.people({
    version: 'v1',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
} 