// The course without a connection: shell/course-worker.js reads the lessons, their
// machine and the manual pages that were saved in Settings or kept from visits. This
// file stands beside the first page, because a service worker serves only its own folder.
self.COURSE_ID = 'network-lab';
importScripts('shell/course-worker.js');
