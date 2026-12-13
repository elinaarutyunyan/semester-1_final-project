import { resetSeed } from './storage.js'

try {
  await resetSeed()
  process.stdout.write('Учебный каталог восстановлен, список заявок очищен.\n')
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : 'Не удалось выполнить seed.'}\n`)
  process.exitCode = 1
}
