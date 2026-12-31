// Pages where a test is being taken must look like the exam: no snow, no
// garland, no helper button. A results page is no longer the test.
const QUIET = /^\/(reading|listening|writing)\/[^/]+|^\/mock-tests\/run|^\/dashboard\/speaking|^\/admin/

export const isQuiet = (path: string | null | undefined): boolean => !!path && QUIET.test(path) && !/\/results$/.test(path)
