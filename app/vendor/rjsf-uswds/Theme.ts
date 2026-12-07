import type { ThemeProps } from '@rjsf/core';
import type { FormContextType, RJSFSchema, StrictRJSFSchema } from '@rjsf/utils';

import ArrayFieldItemButtonsTemplate from './templates/ArrayFieldItemButtonsTemplate';
import ArrayFieldItemTemplate from './templates/ArrayFieldItemTemplate';
import ArrayFieldTemplate from './templates/ArrayFieldTemplate';
import BaseInputTemplate from './templates/BaseInputTemplate';
import DescriptionFieldTemplate from './templates/DescriptionFieldTemplate';
import ErrorListTemplate from './templates/ErrorListTemplate';
import FieldErrorTemplate from './templates/FieldErrorTemplate';
import FieldHelpTemplate from './templates/FieldHelpTemplate';
import FieldTemplate from './templates/FieldTemplate';
import ObjectFieldTemplate from './templates/ObjectFieldTemplate';
import TitleFieldTemplate from './templates/TitleFieldTemplate';
import WrapIfAdditionalTemplate from './templates/WrapIfAdditionalTemplate';
import {
  AddButton,
  ClearButton,
  CopyButton,
  MoveDownButton,
  MoveUpButton,
  RemoveButton,
  SubmitButton,
} from './templates/ButtonTemplates';

import CheckboxWidget from './widgets/CheckboxWidget';
import CheckboxesWidget from './widgets/CheckboxesWidget';
import DateWidget from './widgets/DateWidget';
import EmailWidget from './widgets/EmailWidget';
import RadioWidget from './widgets/RadioWidget';
import SelectWidget from './widgets/SelectWidget';
import TextWidget from './widgets/TextWidget';
import TextareaWidget from './widgets/TextareaWidget';
import URLWidget from './widgets/URLWidget';

/** Generates the USWDS theme for the given generics. */
export function generateTheme<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(): ThemeProps<T, S, F> {
  return {
    templates: {
      ArrayFieldItemButtonsTemplate,
      ArrayFieldItemTemplate,
      ArrayFieldTemplate,
      BaseInputTemplate,
      DescriptionFieldTemplate,
      ErrorListTemplate,
      FieldErrorTemplate,
      FieldHelpTemplate,
      FieldTemplate,
      ObjectFieldTemplate,
      TitleFieldTemplate,
      WrapIfAdditionalTemplate,
      ButtonTemplates: {
        AddButton,
        ClearButton,
        CopyButton,
        MoveDownButton,
        MoveUpButton,
        RemoveButton,
        SubmitButton,
      },
    },
    widgets: {
      CheckboxWidget,
      CheckboxesWidget,
      DateWidget,
      EmailWidget,
      RadioWidget,
      SelectWidget,
      TextWidget,
      TextareaWidget,
      URLWidget,
    },
  };
}

/** The RJSF theme adapting RJSF rendering to USWDS markup and styling. */
const Theme: ThemeProps = generateTheme();

export default Theme;
