import { assertEquals } from 'jsr:@std/assert@1'
import { isoDuration, splitTitle } from './parse.ts'

Deno.test('separa artista y título', () => {
  assertEquals(splitTitle('Natalia Lafourcade - Hasta la Raíz (Official Video)', 'Natalia Lafourcade'), { artist: 'Natalia Lafourcade', title: 'Hasta la Raíz' })
  assertEquals(splitTitle('Café Tacvba - Eres (Video Oficial) [HD]', 'CafeTacvbaVEVO'), { artist: 'Café Tacvba', title: 'Eres' })
  assertEquals(splitTitle('Rock &amp; Roll', 'Led Zeppelin - Topic'), { artist: 'Led Zeppelin', title: 'Rock & Roll' })
  assertEquals(splitTitle('Bohemian Rhapsody (Remastered 2011)', 'Queen Official'), { artist: 'Queen', title: 'Bohemian Rhapsody' })
  assertEquals(splitTitle('Don&#39;t Stop Me Now', 'Queen'), { artist: 'Queen', title: "Don't Stop Me Now" })
})

Deno.test('duraciones ISO 8601', () => {
  assertEquals(isoDuration('PT3M42S'), 222)
  assertEquals(isoDuration('PT1H2M3S'), 3723)
  assertEquals(isoDuration('PT45S'), 45)
  assertEquals(isoDuration(undefined), undefined)
})
