import { useParams } from 'react-router';
import { ActionGroupPage } from '~/features/actions';
import { useApi } from '~/shared/api';
import { NotFoundPage } from './NotFoundPage';

export function GroupPage() {
  const { tag = '' } = useParams();
  const group = useApi().parser.getActionGroups().find((candidate) => candidate.tag === tag);
  return group ? <ActionGroupPage key={tag} group={group} /> : <NotFoundPage />;
}
