import { describe, expect, test } from 'bun:test';
import {
  assetIdsOf,
  assetRef,
  cloudAssets,
  hashImage,
  hydrateExercise,
  isAssetRef,
  packExercise,
  unusedAssetIds,
} from '../src/exercise-assets.js';

const A = 'data:image/jpeg;base64,aaa';
const B = 'data:image/jpeg;base64,bbb';

function exercise() {
  return {
    id: 'ex1',
    title: 'Ойн амьтад',
    rounds: [
      {
        question: 'Энэ ямар амьтан бэ?',
        imageSrc: A,
        options: [
          { imageSrc: A, label: 'Туулай' }, // давхардсан зураг
          { imageSrc: B, label: 'Бамбарууш' },
        ],
      },
      { question: 'Дахин', imageSrc: '', options: [{ imageSrc: B }, { imageSrc: A }] },
    ],
  };
}

describe('hashImage', () => {
  test('ижил зурагт ижил, өөр зурагт өөр hash', async () => {
    expect(await hashImage(A)).toBe(await hashImage(A));
    expect(await hashImage(A)).not.toBe(await hashImage(B));
    expect(await hashImage(A)).toMatch(/^[0-9a-f]{8,16}$/);
  });
});

describe('packExercise', () => {
  test('давхардсан зургийг нэг л asset болгоно', async () => {
    const { exercise: packed, assets } = await packExercise(exercise());
    expect(assets).toHaveLength(2); // A, B хоёр л
    const srcs = [];
    for (const round of packed.rounds) {
      if (round.imageSrc) srcs.push(round.imageSrc);
      for (const option of round.options) if (option.imageSrc) srcs.push(option.imageSrc);
    }
    expect(srcs.every((src) => isAssetRef(src))).toBe(true);
    expect(new Set(srcs).size).toBe(2);
    expect(assets.map((asset) => asset.kind)).toEqual(['asset', 'asset']);
    expect(assets[0].id).toMatch(/^a[0-9a-f]+$/);
  });

  test('аль хэдийн ref болсон зургийг дахин хөрвүүлэхгүй', async () => {
    const first = await packExercise(exercise());
    const again = await packExercise(first.exercise);
    expect(again.assets).toHaveLength(0);
    expect(again.exercise.rounds[0].imageSrc).toBe(first.exercise.rounds[0].imageSrc);
  });

  test('ref-ээс бүтэн зургийг сэргээнэ (round-trip)', async () => {
    const original = exercise();
    const { exercise: packed, assets } = await packExercise(original);
    const map = new Map(assets.map((asset) => [asset.id, asset.src]));
    expect(hydrateExercise(packed, map)).toEqual(original);
  });

  test('олдохгүй asset-ыг ref хэвээр үлдээнэ', async () => {
    const packed = await packExercise({ rounds: [{ question: 'x', imageSrc: A, options: [] }] });
    const hydrated = hydrateExercise(packed.exercise, new Map());
    expect(isAssetRef(hydrated.rounds[0].imageSrc)).toBe(true);
  });

  test('assetRef формат', () => {
    expect(assetRef('a123')).toBe('asset:a123');
    expect(isAssetRef('asset:a123')).toBe(true);
    expect(isAssetRef('data:image/png;base64,xx')).toBe(false);
  });
});

describe('устгах үеийн asset цэвэрлэгээ', () => {
  test('assetIdsOf асуулт ба хариултын ref-уудыг цуглуулна', () => {
    const record = {
      rounds: [
        {
          imageSrc: assetRef('a1'),
          options: [{ imageSrc: assetRef('a2') }, { imageSrc: assetRef('a1') }],
        },
      ],
    };
    expect(assetIdsOf(record)).toEqual(['a1', 'a2']);
    expect(assetIdsOf(exercise())).toEqual([]); // data URL нь ref биш
  });

  test('зөвхөн хэрэглэгдэхгүй болсон id-уудыг буцаана', async () => {
    const { exercise: packed } = await packExercise(exercise());
    const ids = assetIdsOf(packed);
    expect(ids).toHaveLength(2);

    // Нэг зурагтай дасгал үлдсэн бол түүнийг устгахгүй.
    const kept = ids[0];
    expect(unusedAssetIds(ids, [{ rounds: [{ options: [{ imageSrc: assetRef(kept) }] }] }])).toEqual([
      ids[1],
    ]);
  });

  test('давхардсан id, хоосон утгыг цэвэрлэнэ', () => {
    expect(unusedAssetIds(['a1', 'a1', '', null], [])).toEqual(['a1']);
  });

  test('үлдсэн дасгалд ref байхгүй бол бүгдийг чөлөөлнө', async () => {
    const { exercise: packed } = await packExercise(exercise());
    expect(unusedAssetIds(assetIdsOf(packed), [])).toHaveLength(2);
  });
});

describe('cloudAssets', () => {
  test('kind asset бичлэгүүдийг л авна', () => {
    const map = cloudAssets([
      { kind: 'asset', id: 'a1', src: A },
      { kind: 'exercise', id: 'ex1', rounds: [] },
      { kind: 'asset', id: 'a2', src: B },
      null,
    ]);
    expect(map.get('a1')).toBe(A);
    expect(map.get('a2')).toBe(B);
    expect(map.size).toBe(2);
  });

  test('үүлэн дасгалыг asset map-аар сэргээнэ', async () => {
    const { exercise: packed, assets } = await packExercise(exercise());
    const map = cloudAssets(assets);
    const hydrated = hydrateExercise(packed, map);
    expect(hydrated.rounds[0].options[0].imageSrc).toBe(A);
    expect(hydrated.rounds[0].options[1].imageSrc).toBe(B);
  });
});
