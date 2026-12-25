import type { Course, Hole } from '../types';

export const COURSES_DATA: Course[] = [
    {
        id: "1",
        course_name: "Cabeza de Caballo",
        par: 73,
        holes: [
            { number: 1, par: 4, distance: 357, handicap: 13, greenCenter: { latitude: -34.858028, longitude: -58.562285 }, teeLocation: { latitude: -34.857909, longitude: -58.565960 } },
            { number: 2, par: 4, distance: 410, handicap: 3, greenCenter: { latitude: -34.856650, longitude: -58.559537 }, teeLocation: { latitude: -34.857507, longitude: -58.563498 } },
            { number: 3, par: 3, distance: 165, handicap: 15, greenCenter: { latitude: -34.855363, longitude: -58.560074 }, teeLocation: { latitude: -34.856363, longitude: -58.559053 } },
            { number: 4, par: 5, distance: 545, handicap: 1, greenCenter: { latitude: -34.852299, longitude: -58.562854 }, teeLocation: { latitude: -34.856331, longitude: -58.560431 } },
            { number: 5, par: 4, distance: 404, handicap: 5, greenCenter: { latitude: -34.854640, longitude: -58.565046 }, teeLocation: { latitude: -34.851740, longitude: -58.563246 } },
            { number: 6, par: 3, distance: 152, handicap: 17, greenCenter: { latitude: -34.853988, longitude: -58.563448 }, teeLocation: { latitude: -34.854835, longitude: -58.564650 } },
            { number: 7, par: 5, distance: 511, handicap: 9, greenCenter: { latitude: -34.856907, longitude: -58.563911 }, teeLocation: { latitude: -34.853488, longitude: -58.563110 } },
            { number: 8, par: 4, distance: 357, handicap: 11, greenCenter: { latitude: -34.854803, longitude: -58.566151 }, teeLocation: { latitude: -34.857468, longitude: -58.564563 } },
            { number: 9, par: 4, distance: 388, handicap: 7, greenCenter: { latitude: -34.851612, longitude: -58.563949 }, teeLocation: { latitude: -34.854048, longitude: -58.566735 } },
            { number: 10, par: 4, distance: 352, handicap: 14, greenCenter: { latitude: -34.849255, longitude: -58.563476 }, teeLocation: { latitude: -34.851844, longitude: -58.565257 } },
            { number: 11, par: 4, distance: 377, handicap: 10, greenCenter: { latitude: -34.848711, longitude: -58.567405 }, teeLocation: { latitude: -34.848799, longitude: -58.563719 } },
            { number: 12, par: 3, distance: 179, handicap: 12, greenCenter: { latitude: -34.850821, longitude: -58.565751 }, teeLocation: { latitude: -34.849583, longitude: -58.566658 } },
            { number: 13, par: 4, distance: 386, handicap: 4, greenCenter: { latitude: -34.849188, longitude: -58.568266 }, teeLocation: { latitude: -34.851467, longitude: -58.565831 } },
            { number: 14, par: 5, distance: 479, handicap: 6, greenCenter: { latitude: -34.845816, longitude: -58.566140 }, teeLocation: { latitude: -34.848768, longitude: -58.568788 } },
            { number: 15, par: 4, distance: 335, handicap: 16, greenCenter: { latitude: -34.847345, longitude: -58.568488 }, teeLocation: { latitude: -34.844866, longitude: -58.566666 } },
            { number: 16, par: 3, distance: 150, handicap: 18, greenCenter: { latitude: -34.848197, longitude: -58.568877 }, teeLocation: { latitude: -34.846870, longitude: -58.569112 } },
            { number: 17, par: 5, distance: 505, handicap: 2, greenCenter: { latitude: -34.852258, longitude: -58.568123 }, teeLocation: { latitude: -34.848251, longitude: -58.569555 } },
            { number: 18, par: 5, distance: 476, handicap: 8, greenCenter: { latitude: -34.856825, longitude: -58.568333 }, teeLocation: { latitude: -34.852675, longitude: -58.568241 } },
        ]
    },
    {
        id: "2",
        course_name: "Ocaragua Golf Club",
        par: 73,
        holes: [
            { number: 1, par: 4, distance: 421, handicap: 5, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8851649, longitude: -58.7616124 } },
            { number: 2, par: 4, distance: 478, handicap: 3, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8820938, longitude: -58.7646194 } },
            { number: 3, par: 6, distance: 632, handicap: 17, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8796399, longitude: -58.7685792 } },
            { number: 4, par: 3, distance: 165, handicap: 11, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8756882, longitude: -58.7638418 } },
            { number: 5, par: 4, distance: 480, handicap: 1, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8775107, longitude: -58.7637425 } },
            { number: 6, par: 5, distance: 548, handicap: 15, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8801162, longitude: -58.765426 } },
            { number: 7, par: 4, distance: 410, handicap: 17, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8778593, longitude: -58.7607033 } },
            { number: 8, par: 3, distance: 227, handicap: 13, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8807305, longitude: -58.7639057 } },
            { number: 9, par: 5, distance: 552, handicap: 9, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.881335, longitude: -58.7644631 } },
            { number: 10, par: 4, distance: 385, handicap: 6, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8848538, longitude: -58.7625244 } },
            { number: 11, par: 3, distance: 160, handicap: 14, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8838398, longitude: -58.7643696 } },
            { number: 12, par: 5, distance: 546, handicap: 4, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 13, par: 4, distance: 463, handicap: 8, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8825578, longitude: -58.7670991 } },
            { number: 14, par: 4, distance: 376, handicap: 2, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8859755, longitude: -58.7673284 } },
            { number: 15, par: 4, distance: 345, handicap: 12, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8836841, longitude: -58.7644633 } },
            { number: 16, par: 4, distance: 284, handicap: 18, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8858497, longitude: -58.7662115 } },
            { number: 17, par: 3, distance: 172, handicap: 16, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8877995, longitude: -58.7650153 } },
            { number: 18, par: 4, distance: 353, handicap: 10, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8876345, longitude: -58.7644542 } }
        ]
    },
    {
        id: "3",
        course_name: "El Ombú",
        par: 72,
        holes: [
            { number: 1, par: 4, distance: 266, handicap: 11, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8884967, longitude: -58.5800807 } },
            { number: 2, par: 4, distance: 341, handicap: 1, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8897819, longitude: -58.5829692 } },
            { number: 3, par: 3, distance: 131, handicap: 15, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8889906, longitude: -58.5789052 } },
            { number: 4, par: 5, distance: 390, handicap: 5, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8874167, longitude: -58.5822035 } },
            { number: 5, par: 5, distance: 314, handicap: 7, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.891292, longitude: -58.585231 } },
            { number: 6, par: 3, distance: 159, handicap: 17, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8925641, longitude: -58.5825788 } },
            { number: 7, par: 4, distance: 350, handicap: 3, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8934085, longitude: -58.5843948 } },
            { number: 8, par: 4, distance: 296, handicap: 13, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8894523, longitude: -58.5873556 } },
            { number: 9, par: 4, distance: 314, handicap: 9, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8868783, longitude: -58.5886395 } },
            { number: 10, par: 4, distance: 314, handicap: 8, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8898927, longitude: -58.585676 } },
            { number: 11, par: 3, distance: 132, handicap: 14, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8870487, longitude: -58.5849159 } },
            { number: 12, par: 5, distance: 411, handicap: 4, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8874743, longitude: -58.5857279 } },
            { number: 13, par: 4, distance: 331, handicap: 2, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8848249, longitude: -58.5889461 } },
            { number: 14, par: 3, distance: 126, handicap: 18, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.885655, longitude: -58.5859213 } },
            { number: 15, par: 5, distance: 461, handicap: 6, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8835481, longitude: -58.5867453 } },
            { number: 16, par: 5, distance: 474, handicap: 12, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8806262, longitude: -58.5829912 } },
            { number: 17, par: 3, distance: 150, handicap: 16, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8844921, longitude: -58.5861297 } },
            { number: 18, par: 4, distance: 318, handicap: 10, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: -34.8857794, longitude: -58.5856262 } }
        ]
    },
    {
        id: "4",
        course_name: "Goodyear Golf Club",
        par: 60,
        holes: [
            { number: 1, par: 4, distance: 0, handicap: 1, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 2, par: 3, distance: 0, handicap: 3, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 3, par: 3, distance: 0, handicap: 5, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 4, par: 3, distance: 0, handicap: 7, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 5, par: 3, distance: 0, handicap: 9, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 6, par: 4, distance: 0, handicap: 11, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 7, par: 3, distance: 0, handicap: 13, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 8, par: 3, distance: 0, handicap: 15, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 9, par: 4, distance: 0, handicap: 17, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 10, par: 4, distance: 0, handicap: 2, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 11, par: 3, distance: 0, handicap: 4, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 12, par: 3, distance: 0, handicap: 6, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 13, par: 3, distance: 0, handicap: 8, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 14, par: 3, distance: 0, handicap: 10, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 15, par: 4, distance: 0, handicap: 12, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 16, par: 3, distance: 0, handicap: 14, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 17, par: 3, distance: 0, handicap: 16, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } },
            { number: 18, par: 4, distance: 0, handicap: 18, greenCenter: { latitude: 0, longitude: 0 }, teeLocation: { latitude: 0, longitude: 0 } }
        ]
    },
    {
        id: "5",
        course_name: "El Sosiego Country Golf",
        par: 72,
        holes: [
            { number: 1, par: 4, distance: 357 },
            { number: 2, par: 4, distance: 334 },
            { number: 3, par: 4, distance: 307 },
            { number: 4, par: 3, distance: 107 },
            { number: 5, par: 4, distance: 311 },
            { number: 6, par: 4, distance: 313 },
            { number: 7, par: 5, distance: 478 },
            { number: 8, par: 5, distance: 442 },
            { number: 9, par: 3, distance: 122 },
            { number: 10, par: 5, distance: 399 },
            { number: 11, par: 4, distance: 341 },
            { number: 12, par: 4, distance: 347 },
            { number: 13, par: 4, distance: 355 },
            { number: 14, par: 3, distance: 120 },
            { number: 15, par: 5, distance: 433 },
            { number: 16, par: 4, distance: 331 },
            { number: 17, par: 3, distance: 141 },
            { number: 18, par: 4, distance: 355 }
        ]
    }
];

export const DEFAULT_COURSE_ID = "1";

export const getCourseById = (courseId?: string): Course => {
    return COURSES_DATA.find(c => c.id === courseId) || COURSES_DATA[0];
};

// Backward-compatible alias for single-course usages
export const COURSE_DATA: Hole[] = COURSES_DATA[0].holes;
