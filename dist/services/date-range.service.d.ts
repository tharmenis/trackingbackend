export interface DateRange {
    from: number;
    to: number;
}
export declare class InvalidDateRangeError extends Error {
    constructor(message: string);
}
/** Parses the raw `dates` query param string into a concrete { from, to } range. */
export declare function parseDatesParam(raw: string | undefined): DateRange;
/** Throws InvalidDateRangeError if the range spans more than maxRangeDays. */
export declare function assertWithinMaxRange(range: DateRange, maxRangeDays: number): void;
