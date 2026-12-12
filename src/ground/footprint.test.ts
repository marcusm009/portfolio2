import { expect, it } from 'vitest';
import { footprint } from './footprint';

it('lights one upright tile or both occupied tiles on either axis', () => {
    expect(footprint({ x: 0, z: -1 })).toEqual([{ x: 0, z: -1 }]);
    expect(footprint({ x: -1.5, z: 0 })).toEqual([{ x: -2, z: 0 }, { x: -1, z: 0 }]);
    expect(footprint({ x: 1, z: .5 })).toEqual([{ x: 1, z: 0 }, { x: 1, z: 1 }]);
});
