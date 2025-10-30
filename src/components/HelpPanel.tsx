import React from 'react';

export function HelpPanel() {
  return (
    <div className="p-4 border rounded-2xl bg-white shadow-sm text-sm leading-relaxed space-y-4">
      <h2 className="text-base font-semibold">Quoi faire et comment ça marche ?</h2>

      <div>
        <h3 className="font-medium mb-1">Remplir vos paramètres personnels</h3>
        <ul className="list-disc list-inside space-y-1">
          <li>Choisissez vos rôles actifs (Garde, Renfort, Tardif, OHB, PIT) et vos sites.</li>
          <li>Indiquez vos objectifs sur la période (quotas sur 3 mois) = nombre minimal de gardes / renforts / tardifs attribués sur l’ensemble de la période.</li>
          <li>Indiquez vos plafonds hebdomadaires = nombre maximal de gardes / renforts / tardifs par semaine, que le programme ne dépassera pas.</li>
          <li>Indiquez si vous souhaitez diviser vos gardes de week-end.</li>
          <li>Indiquez si vous acceptez d’être planifié pour une garde OHB ou PIT le lendemain d’une garde sur site.</li>
        </ul>
      </div>

      <div>
        <h3 className="font-medium mb-1">Remplir vos desiderata</h3>
        <p>Dans le calendrier ci-dessous, pour chaque date et rôle :</p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>« Je veux »</strong> = vous êtes prioritaire pour ce rôle lors de l’attribution.</li>
          <li><strong>« Si besoin »</strong> = vous êtes disponible mais non prioritaire, toujours dans le respect de vos paramètres personnels.</li>
          <li><strong>« Indisponible »</strong> = vous ne pouvez pas être attribué à ce rôle (60 indisponibilités par rôle et par période).</li>
          <li><strong>« Chimay »</strong> = vous êtes déjà planifié à Chimay ce jour-là, donc inéligible ailleurs.</li>
        </ul>
        <p className="mt-2">Astuce : utilisez les boutons à gauche pour remplir ou réinitialiser toute une ligne en un clic.</p>
      </div>

      <div>
        <h3 className="font-medium mb-1">Une fois terminé</h3>
        <ul className="list-disc list-inside space-y-1">
          <li>Enregistrez un brouillon pour revenir plus tard.</li>
          <li>Exportez vos choix en Excel pour garder une copie.</li>
          <li><strong>Soumettez vos desiderata</strong> — attention, la soumission est <u>définitive</u>.</li>
        </ul>
      </div>

      <div>
        <h3 className="font-medium mb-1">Comment fonctionne l’attribution ?</h3>
        <ul className="list-disc list-inside space-y-1">
          <li>Respect des contraintes : rôles activés, quotas par période, plafonds hebdomadaires, divisions WE…</li>
          <li>Objectif : que tout le monde atteigne ses minima, avec une répartition équitable en cas d’offre limitée.</li>
          <li>Répartition lissée pour éviter les « blocs » de gardes concentrées.</li>
          <li>Priorité donnée aux « Je veux » et aux week-ends en cas d’égalité.</li>
          <li>Mettre plus de « Je veux » ne donne pas plus de gardes : augmentez vos quotas pour cela.</li>
          <li>Un rôle supplémentaire n’est attribué qu’une fois que tout le monde a déjà reçu un rôle en plus de son minimum.</li>
        </ul>
      </div>
    </div>
  );
}
