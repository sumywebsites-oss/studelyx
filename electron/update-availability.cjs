function updateAvailability({packaged,variant,configExists}) {
  if (!packaged) return {available:false,message:'Проверка обновлений доступна только в установленной версии.'};
  if (variant === 'legacy' || variant === 'preview') return {available:false,message:'Эта отдельная сборка не заменяется обновлениями основной версии.'};
  if (!configExists) return {available:false,message:'В этой частной сборке источник обновлений не настроен. Новую версию можно установить вручную поверх текущей, сохранив данные.'};
  return {available:true,message:''};
}
module.exports={updateAvailability};
