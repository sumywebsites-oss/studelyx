import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { useTranslation } from '../i18n'

export function NotFoundPage() {
  const { t } = useTranslation()
  return <EmptyState title={t('notFound.title')} action={<Link className="primary-button" to="/"><ArrowLeft size={16} />{t('nav.home')}</Link>} />
}
